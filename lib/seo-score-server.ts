import {
  buildSeoScoreAudit,
  type SeoScoreAudit,
} from "./seo-score.ts";
import { ADAT_DEFAULT_OG_IMAGE } from "./page-seo.ts";
import { DEFAULT_ASSETS_URL } from "./media-url.ts";
import { SITE_URL, toAbsoluteSiteUrl } from "./site-url.ts";
import {
  SEO_PAGE_KEYS,
  type LandingContent,
} from "./landing-content.ts";

/**
 * Penilaian skor SEO di server saat simpan draf dan publish.
 *
 * Dimensi gambar berbagi unggahan khusus tidak tersimpan di CMS, jadi
 * server membaca kepala berkas gambar dari host sendiri saja
 * (assets.ulemika.id, Supabase Storage proyek, atau domain situs)
 * untuk memastikan ukurannya benar-benar 1200×630. Kegagalan probe
 * tidak pernah memblokir simpan/publish: cek gambar hanya kehilangan
 * poin dimensi, sama seperti skor rendah yang tidak menghalangi terbit.
 */

export function parseImageDimensions(
  bytes: Uint8Array
): { width: number; height: number } | null {
  // PNG: IHDR di offset 16.
  if (
    bytes.length >= 24 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return { width: view.getUint32(16), height: view.getUint32(20) };
  }
  // JPEG: cari segmen SOF0/SOF2.
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 <= bytes.length) {
      if (bytes[offset] !== 0xff) return null;
      const marker = bytes[offset + 1];
      const length = (bytes[offset + 2] << 8) + bytes[offset + 3];
      if (marker === 0xc0 || marker === 0xc2) {
        return {
          height: (bytes[offset + 5] << 8) + bytes[offset + 6],
          width: (bytes[offset + 7] << 8) + bytes[offset + 8],
        };
      }
      if (length < 2) return null;
      offset += 2 + length;
    }
    return null;
  }
  // WebP: VP8X menyimpan canvas-1 di offset 24 (24-bit LE).
  if (
    bytes.length >= 30 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  ) {
    const chunk = String.fromCharCode(...bytes.slice(12, 16));
    if (chunk === "VP8X") {
      const width =
        1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
      const height =
        1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
      return { width, height };
    }
    if (chunk === "VP8L" && bytes.length >= 25) {
      const bits =
        bytes[21] | (bytes[22] << 8) | (bytes[23] << 16) | (bytes[24] << 24);
      return {
        width: 1 + (bits & 0x3fff),
        height: 1 + ((bits >> 14) & 0x3fff),
      };
    }
    if (chunk === "VP8 " && bytes.length >= 30) {
      return {
        width: ((bytes[27] << 8) | bytes[26]) & 0x3fff,
        height: ((bytes[29] << 8) | bytes[28]) & 0x3fff,
      };
    }
  }
  return null;
}

function isOwnImageUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    return (
      parsed.origin === DEFAULT_ASSETS_URL ||
      parsed.origin === new URL(SITE_URL).origin ||
      /^[a-z0-9]+\.supabase\.co$/i.test(parsed.hostname)
    );
  } catch {
    return false;
  }
}

async function probeDimensions(
  url: string
): Promise<{ width: number; height: number } | null> {
  const absolute = toAbsoluteSiteUrl(url);
  if (!isOwnImageUrl(absolute)) return null;
  try {
    const res = await fetch(absolute, {
      headers: { Range: "bytes=0-65535" },
      redirect: "error",
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok && res.status !== 206) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    return parseImageDimensions(bytes.slice(0, 65536));
  } catch {
    return null;
  }
}

export async function buildServerSeoScoreAudit(
  content: LandingContent,
  submitted?: unknown
): Promise<SeoScoreAudit> {
  const urls = new Set<string>();
  for (const article of content.blog.articles) {
    const url = article.ogImage?.trim() || article.coverImage?.trim();
    if (url) urls.add(url);
  }
  for (const adat of content.adatPages) {
    urls.add(adat.ogImage?.trim() || ADAT_DEFAULT_OG_IMAGE);
  }
  for (const key of SEO_PAGE_KEYS) {
    urls.add(content.pageSeo[key].ogImage.trim() || "/opengraph-image.jpg");
  }
  const ogDimensions: Record<string, { width: number; height: number }> = {};
  await Promise.all(
    [...urls].slice(0, 48).map(async (url) => {
      const dims = await probeDimensions(url);
      if (dims) ogDimensions[url] = dims;
    })
  );
  const audit = buildSeoScoreAudit(content, { ogDimensions, submitted });
  for (const entry of audit.entries) {
    const reverted = entry.failed.find((f) => f.id === "gambar-khusus");
    if (reverted && /tidak menempel/.test(reverted.label)) {
      console.warn(
        `[seo-score] gambar unggahan ${entry.kind} ${entry.key} tidak menempel setelah normalisasi`
      );
    }
  }
  return audit;
}
