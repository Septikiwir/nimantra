import { NextResponse, type NextRequest } from "next/server";

/**
 * Redirect 301 per-URL saat migrasi domain ke domain kanonik final
 * (mis. CANONICAL_HOST=ulemika.id). Selama CANONICAL_HOST belum diisi,
 * middleware menjadi no-op agar deployment Vercel saat ini tetap berjalan normal.
 */
export function middleware(request: NextRequest) {
  const canonicalHost = (process.env.CANONICAL_HOST || "").trim().toLowerCase();
  const method = request.method.toUpperCase();
  const host = (request.headers.get("host") || "").split(":")[0].toLowerCase();
  const shouldRedirect =
    Boolean(canonicalHost) &&
    (method === "GET" || method === "HEAD") &&
    Boolean(host) &&
    host !== canonicalHost &&
    (host === "nimantra.vercel.app" || host === `www.${canonicalHost}`);

  if (shouldRedirect) {
    const target = new URL(request.url);
    target.protocol = "https:";
    target.host = canonicalHost;
    target.port = "";
    return NextResponse.redirect(target, 301);
  }

  const response = NextResponse.next();
  if (request.cookies.has("__prerender_bypass")) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
