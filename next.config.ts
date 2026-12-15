import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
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
