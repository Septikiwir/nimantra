import { NextResponse, type NextRequest } from "next/server";

/**
 * Proxy Next.js untuk menangani subdomain portal pengantin (`tamu.<domain>`)
 * secara agnostik terhadap domain induk (berlaku untuk `tamu.nimantra.vercel.app`
 * maupun domain baru seperti `tamu.domainbaru.com`).
 */
export function proxy(request: NextRequest) {
  const rawHost =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    request.nextUrl.host ||
    "";
  const host = rawHost.split(",")[0].split(":")[0].trim().toLowerCase();

  if (!host.startsWith("tamu.")) {
    return NextResponse.next();
  }

  const { pathname } = request.nextUrl;

  if (pathname === "/api/tamu" || pathname.startsWith("/api/tamu/")) {
    return NextResponse.next();
  }

  if (pathname === "/" || pathname === "/tamu") {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = "/tamu";
    return NextResponse.rewrite(rewriteUrl);
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const fallbackUrl = request.nextUrl.clone();
  fallbackUrl.pathname = "/";
  return NextResponse.redirect(fallbackUrl);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|brand/|templates/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|woff2?|otf|ttf|mp3|mp4|css|ico)$).*)",
  ],
};
