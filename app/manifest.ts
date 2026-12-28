import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ulemika — Undangan Pernikahan Digital",
    short_name: "Ulemika",
    description:
      "Undangan pernikahan digital, dibuatkan sampai siap dibagikan.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f5f2",
    theme_color: "#0156fc",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
