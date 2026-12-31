import { NextResponse, type NextRequest } from "next/server";

/**
 * Proxy Next.js (konvensi Next.js 16 pengganti `middleware.ts`) untuk:
 * 1. Menangani subdomain portal pengantin (`tamu.<domain>`) secara agnostik
 *    terhadap domain induk (`tamu.nimantra.vercel.app` maupun `tamu.ulemika.id`).
 * 2. Redirect 301 per-URL ke domain kanonik final bila `CANONICAL_HOST` diisi.
 * 3. Memaksa header `X-Robots-Tag: noindex, nofollow` pada sesi Draft Preview.
 */
function withPreviewNoIndex(request: NextRequest, response: NextResponse): NextResponse {
  if (request.cookies.has("__prerender_bypass")) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

export function proxy(request: NextRequest) {
  const rawHost =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    request.nextUrl.host ||
    "";
  const host = rawHost.split(",")[0].split(":")[0].trim().toLowerCase();

  if (host.startsWith("tamu.")) {
    const { pathname } = request.nextUrl;

    if (pathname === "/api/tamu" || pathname.startsWith("/api/tamu/")) {
      return withPreviewNoIndex(request, NextResponse.next());
    }

    if (pathname === "/" || pathname === "/tamu") {
      const rewriteUrl = request.nextUrl.clone();
      rewriteUrl.pathname = "/tamu";
      return withPreviewNoIndex(request, NextResponse.rewrite(rewriteUrl));
    }

    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const fallbackUrl = request.nextUrl.clone();
    fallbackUrl.pathname = "/";
    return NextResponse.redirect(fallbackUrl);
  }

  // Slug sampah satu segmen yang hanya berisi tanda baca (mis. "/&" dari
  // tautan rusak yang ditemukan Search Console sebagai noindex) tidak
  // pernah bisa menjadi slug undangan/adat yang sah, jadi arahkan permanen
  // ke beranda alih-alih menyajikan 404 ber-noindex.
  if (/^\/[^a-zA-Z0-9\/._~-]+$/.test(request.nextUrl.pathname)) {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = "/";
    homeUrl.search = "";
    return NextResponse.redirect(homeUrl, 301);
  }

  const canonicalHost = (process.env.CANONICAL_HOST || "").trim().toLowerCase();
  const method = request.method.toUpperCase();
  if (
    canonicalHost &&
    (method === "GET" || method === "HEAD") &&
    Boolean(host) &&
    host !== canonicalHost &&
    (host === "nimantra.vercel.app" || host === `www.${canonicalHost}`)
  ) {
    const target = new URL(request.url);
    target.protocol = "https:";
    target.host = canonicalHost;
    target.port = "";
    return NextResponse.redirect(target, 301);
  }

  return withPreviewNoIndex(request, NextResponse.next());
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|brand/|templates/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|woff2?|otf|ttf|mp3|mp4|css|ico)$).*)",
  ],
};
