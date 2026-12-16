import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Serve modern formats and keep optimized variants cached for a year;
    // the default short TTL made the optimizer re-download originals from
    // Supabase Storage (counted as egress) again and again.
    formats: ["image/avif", "image/webp"],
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
          // No X-Frame-Options / frame-ancestors on purpose: public
          // invitations may legitimately be embedded by partners, and
          // blocking framing would break those embeds.
        ],
      },
    ];
  },
};

export default nextConfig;
