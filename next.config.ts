import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Serve modern formats and keep optimized variants cached for a year;
    // the default short TTL made the optimizer re-download originals from
    // Supabase Storage (counted as egress) again and again.
    formats: ["image/avif", "image/webp"],
    // 55 untuk thumbnail orbit/kartu seukuran tampil, 75 bawaan.
    qualities: [55, 75],
    minimumCacheTTL: 31536000,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "picsum.photos",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "cgegtmdyyjxzyijoziav.supabase.co",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "moiverzptaelrnqfmsjo.supabase.co",
        pathname: "/**",
      },
      {
        // Persiapan Tahap 3 migrasi: media Cloudflare R2.
        protocol: "https",
        hostname: "assets.ulemika.id",
        pathname: "/**",
      },
    ],
  },
  async headers() {
    return [
      {
        // Static public assets: long-lived cache so repeat guest views do
        // not re-download the same files. (Names are stable; replace a
        // file under a new name when it must change immediately.)
        source: "/:path*.(jpg|jpeg|png|webp|avif|gif|svg|mp4|webm|mp3|woff|woff2|ttf|otf)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin-allow-popups",
          },
          // Vercel serves HTTPS only; HSTS without preload is safe here.
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains",
          },
          // CSP bertahap: report-only dulu agar pelanggaran terlihat
          // tanpa memblokir embed/media yang sah. Naikkan menjadi
          // enforcing setelah laporan bersih.
          {
            key: "Content-Security-Policy-Report-Only",
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob: https:",
              "media-src 'self' blob: https:",
              "font-src 'self' data:",
              "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://assets.ulemika.id https://www.google-analytics.com https://*.google-analytics.com https://www.googletagmanager.com",
              "frame-src 'self' https://www.google.com https://maps.google.com https://www.youtube.com https://www.youtube-nocookie.com",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join("; "),
          },
          // No global X-Frame-Options / frame-ancestors on purpose:
          // public invitations may legitimately be embedded by
          // partners. Anti-framing enforcing hanya di permukaan
          // sensitif di bawah (admin/dashboard/login).
        ],
      },
      {
        source: "/fizah-hanif",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      ...["/admin/:path*", "/dashboard/:path*", "/login", "/onboarding"].map(
        (source) => ({
          source,
          headers: [
            { key: "X-Frame-Options", value: "DENY" },
            {
              key: "Content-Security-Policy",
              value: "frame-ancestors 'none'",
            },
          ],
        })
      ),
    ];
  },
};

export default nextConfig;
