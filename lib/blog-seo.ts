export const SITE_URL = "https://nimantra.vercel.app";

export const ARTICLE_COVER_IMAGES = [
  "/categories/modern-minimalis.jpg",
  "/categories/klasik-vintage.jpg",
  "/categories/floral-romantis.jpg",
  "/categories/luxury-sinematik.jpg",
  "/categories/islami-syari.jpg",
  "/categories/adat-nusantara.jpg",
] as const;

export function getArticleCoverImage(index: number): string {
  const safeIndex = index >= 0 ? index : 0;
  return ARTICLE_COVER_IMAGES[safeIndex % ARTICLE_COVER_IMAGES.length];
}

const INDONESIAN_MONTHS: Record<string, string> = {
  januari: "01",
  februari: "02",
  maret: "03",
  april: "04",
  mei: "05",
  juni: "06",
  juli: "07",
  agustus: "08",
  september: "09",
  oktober: "10",
  november: "11",
  desember: "12",
};

/**
 * Parse human-readable Indonesian dates ("12 Desember 2026") to ISO-8601
 * strings for `<time dateTime>`, Open Graph, Schema.org, and sitemap.xml.
 */
export function parseIndonesianDateToIso(dateStr: string): string {
  const cleaned = dateStr.trim();
  const match = cleaned.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (match) {
    const day = match[1].padStart(2, "0");
    const month = INDONESIAN_MONTHS[match[2].toLowerCase()];
    const year = match[3];
    if (month) {
      return `${year}-${month}-${day}T08:00:00+07:00`;
    }
  }
  const parsed = Date.parse(cleaned);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString();
  }
  return "2026-12-01T08:00:00+07:00";
}

export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

export type CmsBlock =
  | { type: "h2"; id: string; text: string }
  | { type: "h3"; id: string; text: string }
  | { type: "p"; text: string }
  | { type: "blockquote"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "image"; src: string; alt: string; caption: string };

/**
 * Foto di dalam isi artikel hanya boleh berasal dari storage Nimantra
 * sendiri (folder blog hasil unggahan admin utama) atau aset lokal situs.
 * Host eksternal ditolak agar isi CMS tidak bisa menanam gambar pihak
 * ketiga (pelacak, konten berubah, atau media undangan pasangan lain).
 */
export function isAllowedCmsImageUrl(value: string): boolean {
  const url = value.trim();
  if (/^\/(categories|blog)\/[A-Za-z0-9._/-]+\.(?:jpe?g|png|webp|avif)$/i.test(url)) {
    return !url.includes("..");
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  if (!/^[a-z0-9]+\.supabase\.co$/i.test(parsed.hostname)) return false;
  return /^\/storage\/v1\/object\/public\/invitations\/account-[0-9a-f-]{36}\/blog\/[A-Za-z0-9._-]+\.(?:jpe?g|png|webp|avif)$/i.test(
    parsed.pathname
  );
}

const CMS_IMAGE_LINE = /^!\[([^\]]*)\]\((\S+?)(?:\s+"([^"]*)")?\)$/;

function cleanImageText(value: string, max: number): string {
  return value.replace(/[\[\]"]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Baris markdown foto yang disisipkan editor blog ke isi artikel. */
export function buildCmsImageMarkdown(input: {
  src: string;
  alt: string;
  caption?: string;
}): string {
  const caption = cleanImageText(input.caption ?? "", 200);
  const alt = cleanImageText(input.alt, 160) || caption || "Foto artikel";
  return caption
    ? `![${alt}](${input.src} "${caption}")`
    : `![${alt}](${input.src})`;
}

/**
 * Buang baris foto ber-host tidak diizinkan dari badan CMS (dipakai saat
 * normalisasi dokumen CMS tersimpan, sebelum sampai ke halaman publik).
 */
export function sanitizeCmsBodyImages(body: string): string {
  return body
    .split("\n")
    .filter((rawLine) => {
      const match = rawLine.trim().match(CMS_IMAGE_LINE);
      return !match || isAllowedCmsImageUrl(match[2]);
    })
    .join("\n");
}

export type ArticleHeading = {
  level: 2 | 3;
  id: string;
  text: string;
};

/**
 * Parse plain CMS text cleanly without accepting arbitrary HTML markup.
 * Supports `## heading`, `### subheading`, `> callout`, `- bullet`, `1. step`,
 * `![alt](url "caption")` photos from Nimantra storage, and paragraph
 * lines separated by newlines. Photo lines with a disallowed host are
 * dropped, never rendered.
 */
export function parseCmsBlocks(body: string): CmsBlock[] {
  const blocks: CmsBlock[] = [];
  const usedIds = new Map<string, number>();

  const uniqueId = (raw: string) => {
    const base = slugifyHeading(raw) || "bagian";
    const count = usedIds.get(base) ?? 0;
    usedIds.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  };

  for (const rawLine of body.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;

    const imageMatch = line.match(CMS_IMAGE_LINE);
    if (imageMatch) {
      const [, rawAlt, src, rawCaption] = imageMatch;
      if (isAllowedCmsImageUrl(src)) {
        const caption = cleanImageText(rawCaption ?? "", 200);
        blocks.push({
          type: "image",
          src,
          alt: cleanImageText(rawAlt, 160) || caption || "Foto artikel",
          caption,
        });
      }
      continue;
    }

    if (line.startsWith("### ")) {
      const text = line.slice(4).trim();
      if (text) blocks.push({ type: "h3", id: uniqueId(text), text });
      continue;
    }

    if (line.startsWith("## ")) {
      const text = line.slice(3).trim();
      if (text) blocks.push({ type: "h2", id: uniqueId(text), text });
      continue;
    }

    if (line.startsWith("> ")) {
      const text = line.slice(2).trim();
      if (text) blocks.push({ type: "blockquote", text });
      continue;
    }

    if (line.startsWith("- ")) {
      const item = line.slice(2).trim();
      if (!item) continue;
      const last = blocks[blocks.length - 1];
      if (last?.type === "ul") last.items.push(item);
      else blocks.push({ type: "ul", items: [item] });
      continue;
    }

    const olMatch = line.match(/^\d+\.\s+(.+)$/);
    if (olMatch) {
      const item = olMatch[1].trim();
      if (!item) continue;
      const last = blocks[blocks.length - 1];
      if (last?.type === "ol") last.items.push(item);
      else blocks.push({ type: "ol", items: [item] });
      continue;
    }

    blocks.push({ type: "p", text: line });
  }

  return blocks;
}

export function extractArticleStats(body: string): {
  headings: ArticleHeading[];
  wordCount: number;
  readingMinutes: number;
} {
  const blocks = parseCmsBlocks(body);
  const headings: ArticleHeading[] = [];

  for (const block of blocks) {
    if (block.type === "h2") {
      headings.push({ level: 2, id: block.id, text: block.text });
    } else if (block.type === "h3") {
      headings.push({ level: 3, id: block.id, text: block.text });
    }
  }

  const cleanWords = body
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>-]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const wordCount = cleanWords.length;
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 180));

  return { headings, wordCount, readingMinutes };
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
