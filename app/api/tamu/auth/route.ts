import { NextResponse } from "next/server";
import { cleanPortalSlug } from "@/lib/guest-portal";
import {
  PORTAL_COOKIE_MAX_AGE_SECONDS,
  createPortalServiceClient,
  enforcePortalPinRateLimit,
  guestPortalSecret,
  loadPortalInvitationBySlug,
  portalCookieName,
  readCookieFromHeader,
  signPortalSessionToken,
  verifyPortalSessionToken,
  verifyWeddingPin,
} from "@/lib/guest-portal-server";

function isHttpsRequest(request: Request): boolean {
  const proto = request.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  return request.url.startsWith("https://");
}

export async function GET(request: Request) {
  const supabase = createPortalServiceClient();
  const secret = guestPortalSecret();
  if (!supabase || !secret) {
    return NextResponse.json(
      { error: "Konfigurasi server portal tamu belum lengkap" },
      { status: 500 }
    );
  }

  const rawSlug = new URL(request.url).searchParams.get("id") || "";
  const slug = cleanPortalSlug(rawSlug);
  if (!slug) {
    return NextResponse.json(
      { error: "Parameter ?id=<slug> undangan wajib diisi" },
      { status: 400 }
    );
  }

  const loaded = await loadPortalInvitationBySlug(supabase, slug);
  if (!loaded.ok) {
    return NextResponse.json({ error: loaded.error }, { status: loaded.status });
  }
  const { invitation } = loaded;
  const cookieName = portalCookieName(invitation.slug, secret);
  const rawToken = readCookieFromHeader(request.headers.get("cookie"), cookieName);
  const authenticated = verifyPortalSessionToken(
    rawToken,
    invitation.slug,
    invitation.expectedPin,
    secret
  );

  return NextResponse.json({
    ok: true,
    authenticated,
    pinConfigured: Boolean(invitation.expectedPin),
    slug: invitation.slug,
    brideName: invitation.brideName,
    groomName: invitation.groomName,
    coupleNames: invitation.coupleNames,
    templateVersion: invitation.templateVersion,
    entitlementType: invitation.entitlementType,
    religion: invitation.religion,
  });
}

export async function POST(request: Request) {
  const supabase = createPortalServiceClient();
  const secret = guestPortalSecret();
  if (!supabase || !secret) {
    return NextResponse.json(
      { error: "Konfigurasi server portal tamu belum lengkap" },
      { status: 500 }
    );
  }

  const body = await request.json().catch(() => null);
  const input = (body ?? {}) as Record<string, unknown>;
  const slug = cleanPortalSlug(
    typeof input.slug === "string" ? input.slug : ""
  );
  if (!slug) {
    return NextResponse.json({ error: "Slug undangan wajib diisi" }, { status: 400 });
  }

  const rate = await enforcePortalPinRateLimit(supabase, request, slug, secret);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: "Terlalu banyak percobaan PIN. Tunggu beberapa menit lalu coba lagi.",
      },
      { status: 429 }
    );
  }

  const loaded = await loadPortalInvitationBySlug(supabase, slug);
  if (!loaded.ok) {
    return NextResponse.json({ error: loaded.error }, { status: loaded.status });
  }
  const { invitation } = loaded;
  if (!invitation.expectedPin) {
    return NextResponse.json(
      {
        error:
          "PIN belum tersedia karena Tanggal Acara undangan ini belum diisi di admin.",
      },
      { status: 400 }
    );
  }

  if (!verifyWeddingPin(input.pin, invitation.expectedPin)) {
    return NextResponse.json(
      {
        error:
          "PIN salah. Gunakan 6 digit tanggal pernikahan (DDMMYY), contoh 17 April 2027 → 170427.",
      },
      { status: 401 }
    );
  }

  const token = signPortalSessionToken(
    invitation.slug,
    invitation.expectedPin,
    secret
  );
  const response = NextResponse.json({
    ok: true,
    authenticated: true,
    slug: invitation.slug,
    brideName: invitation.brideName,
    groomName: invitation.groomName,
    coupleNames: invitation.coupleNames,
    templateVersion: invitation.templateVersion,
    entitlementType: invitation.entitlementType,
    religion: invitation.religion,
  });

  response.cookies.set({
    name: portalCookieName(invitation.slug, secret),
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(request),
    path: "/",
    maxAge: PORTAL_COOKIE_MAX_AGE_SECONDS,
  });

  return response;
}

export async function DELETE(request: Request) {
  const secret = guestPortalSecret();
  const body = await request.json().catch(() => null);
  const querySlug = new URL(request.url).searchParams.get("id") || "";
  const bodySlug =
    body && typeof body === "object" && typeof (body as Record<string, unknown>).slug === "string"
      ? ((body as Record<string, unknown>).slug as string)
      : "";
  const slug = cleanPortalSlug(bodySlug || querySlug);
  const response = NextResponse.json({ ok: true, authenticated: false });
  if (secret && slug) {
    response.cookies.set({
      name: portalCookieName(slug, secret),
      value: "",
      httpOnly: true,
      sameSite: "lax",
      secure: isHttpsRequest(request),
      path: "/",
      maxAge: 0,
    });
  }
  return response;
}
