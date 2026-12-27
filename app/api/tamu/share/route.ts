import { NextResponse } from "next/server";
import { cleanPortalSlug } from "@/lib/guest-portal";
import {
  createPortalServiceClient,
  guestPortalSecret,
  loadPortalInvitationBySlug,
  portalCookieName,
  readCookieFromHeader,
  verifyPortalSessionToken,
} from "@/lib/guest-portal-server";
import {
  addInvitationShareGuests,
  loadInvitationShareState,
  removeInvitationShareGuest,
  saveInvitationShareTemplate,
  toggleInvitationShareGuestSent,
} from "@/lib/server-share";

async function authorizePortalRequest(request: Request, rawSlug: string) {
  const supabase = createPortalServiceClient();
  const secret = guestPortalSecret();
  if (!supabase || !secret) {
    return {
      ok: false as const,
      status: 500,
      error: "Konfigurasi server portal tamu belum lengkap",
    };
  }
  const slug = cleanPortalSlug(rawSlug);
  if (!slug) {
    return { ok: false as const, status: 400, error: "Slug undangan wajib diisi" };
  }
  const loaded = await loadPortalInvitationBySlug(supabase, slug);
  if (!loaded.ok) {
    return { ok: false as const, status: loaded.status, error: loaded.error };
  }
  const { invitation } = loaded;
  const cookieName = portalCookieName(invitation.slug, secret);
  const token = readCookieFromHeader(request.headers.get("cookie"), cookieName);
  const valid = verifyPortalSessionToken(
    token,
    invitation.slug,
    invitation.expectedPin,
    secret
  );
  if (!valid) {
    return {
      ok: false as const,
      status: 401,
      error: "Sesi berakhir atau PIN belum diverifikasi. Masukkan PIN terlebih dahulu.",
    };
  }
  return { ok: true as const, supabase, invitation };
}

export async function GET(request: Request) {
  const slug = new URL(request.url).searchParams.get("slug") || "";
  const auth = await authorizePortalRequest(request, slug);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const result = await loadInvitationShareState(
    auth.supabase,
    auth.invitation.id,
    auth.invitation.religion
  );
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, shareSchemaMissing: result.shareSchemaMissing },
      { status: result.status }
    );
  }
  return NextResponse.json({
    template: result.data.template,
    religion: auth.invitation.religion,
    guests: result.data.guests,
  });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const input = (body ?? {}) as Record<string, unknown>;
  const slug = typeof input.slug === "string" ? input.slug : "";
  const auth = await authorizePortalRequest(request, slug);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (input.template !== undefined) {
    const saved = await saveInvitationShareTemplate(
      auth.supabase,
      auth.invitation.id,
      input.template,
      null
    );
    if (!saved.ok) {
      return NextResponse.json({ error: saved.error }, { status: saved.status });
    }
    return NextResponse.json(saved.data);
  }

  const added = await addInvitationShareGuests(auth.supabase, auth.invitation.id, {
    namesText: input.namesText,
    name: input.name,
  });
  if (!added.ok) {
    return NextResponse.json({ error: added.error }, { status: added.status });
  }
  return NextResponse.json(added.data);
}

export async function PATCH(request: Request) {
  const body = await request.json().catch(() => null);
  const input = (body ?? {}) as Record<string, unknown>;
  const slug = typeof input.slug === "string" ? input.slug : "";
  const auth = await authorizePortalRequest(request, slug);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const toggled = await toggleInvitationShareGuestSent(
    auth.supabase,
    auth.invitation.id,
    input.id,
    input.sent
  );
  if (!toggled.ok) {
    return NextResponse.json({ error: toggled.error }, { status: toggled.status });
  }
  return NextResponse.json(toggled.data);
}

export async function DELETE(request: Request) {
  const body = await request.json().catch(() => null);
  const input = (body ?? {}) as Record<string, unknown>;
  const slug = typeof input.slug === "string" ? input.slug : "";
  const auth = await authorizePortalRequest(request, slug);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const removed = await removeInvitationShareGuest(
    auth.supabase,
    auth.invitation.id,
    input.id
  );
  if (!removed.ok) {
    return NextResponse.json({ error: removed.error }, { status: removed.status });
  }
  return NextResponse.json(removed.data);
}
