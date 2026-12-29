import { SITE_URL, toAbsoluteSiteUrl } from "./site-url.ts";
import { DEFAULT_ASSETS_URL } from "./media-url.ts";

export { SITE_URL };

export const ARTICLE_COVER_IMAGES = [
  "/categories/modern-minimalis.jpg",
  "/categories/klasik-vintage.jpg",
  "/categories/floral-romantis.jpg",
  "/categories/luxury-sinematik.jpg",
  "/categories/islami-syari.jpg",
  "/categories/adat-nusantara.jpg",
] as const;

export const ARTICLE_CATEGORIES = [
  "Panduan",
  "Tips Desain",
  "Persiapan Acara",
  "Fitur & Teknis",
  "Etika Tamu",
  "Vendor",
] as const;

export function getArticleCoverImage(index: number): string {
  const safeIndex = index >= 0 ? index : 0;
  return ARTICLE_COVER_IMAGES[safeIndex % ARTICLE_COVER_IMAGES.length];
}

export function resolveArticleCover(
  article: { coverImage?: string | null },
  index: number
): string {
  const custom = (article.coverImage ?? "").trim();
  if (custom && isAllowedCmsImageUrl(custom)) return custom;
  return getArticleCoverImage(index);
}

export function toAbsoluteBlogImageUrl(src: string): string {
  return toAbsoluteSiteUrl(src);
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

const INDONESIAN_MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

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

/** Konversi tanggal Indonesia ("12 Desember 2026") -> "YYYY-MM-DD" untuk input[type=date]. */
export function toDateInputValue(dateStr: string): string {
  const cleaned = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return cleaned;
  const match = cleaned.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (match) {
    const day = match[1].padStart(2, "0");
    const month = INDONESIAN_MONTHS[match[2].toLowerCase()];
    if (month) return `${match[3]}-${month}-${day}`;
  }
  return "";
}

/** Konversi "YYYY-MM-DD" atau Date -> format tanggal Indonesia ("27 Desember 2026"). */
export function formatIndonesianDate(input: string | Date): string {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return "";
    return `${input.getDate()} ${INDONESIAN_MONTH_NAMES[input.getMonth()]} ${input.getFullYear()}`;
  }
  const match = input.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return input.trim();
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = INDONESIAN_MONTH_NAMES[monthIdx];
  if (!monthName || day < 1 || day > 31) return input.trim();
  return `${day} ${monthName} ${year}`;
}

export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

export function slugifyArticleTitle(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

export type CmsBlock =
  | { type: "h2"; id: string; text: string }
  | { type: "h3"; id: string; text: string }
  | { type: "p"; text: string }
  | { type: "blockquote"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "image"; src: string; alt: string; caption: string };

export type InlineCmsToken =
  | { type: "text"; text: string }
  | { type: "bold"; text: string }
  | { type: "italic"; text: string }
  | { type: "link"; label: string; href: string; external: boolean };

export function isAllowedCmsLinkHref(rawHref: string): {
  allowed: boolean;
  href: string;
  external: boolean;
} {
  const href = rawHref.trim();
  if (!href) return { allowed: false, href: "", external: false };
  if (href.startsWith("/") && !href.startsWith("//")) {
    return { allowed: true, href, external: false };
  }
  if (href.startsWith("#") && href.length > 1) {
    return { allowed: true, href, external: false };
  }
  try {
    const parsed = new URL(href);
    if (parsed.protocol === "https:") {
      return { allowed: true, href: parsed.toString(), external: true };
    }
  } catch {
    return { allowed: false, href: "", external: false };
  }
  return { allowed: false, href: "", external: false };
}

/**
 * Parse format inline aman tanpa HTML mentah:
 * **tebal**, *miring*, dan [teks](/path-internal-atau-https).
 */
export function parseInlineCms(text: string): InlineCmsToken[] {
  const tokens: InlineCmsToken[] = [];
  const pattern = /(\*\*[^*\n]+?\*\*|\*[^*\n]+?\*|\[[^\]\n]+\]\([^\s)]+\))/g;
  let lastIndex = 0;

  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      tokens.push({ type: "text", text: text.slice(lastIndex, index) });
    }
    const raw = match[0];
    if (raw.startsWith("**") && raw.endsWith("**")) {
      tokens.push({ type: "bold", text: raw.slice(2, -2) });
    } else if (raw.startsWith("*") && raw.endsWith("*")) {
      tokens.push({ type: "italic", text: raw.slice(1, -1) });
    } else {
      const linkMatch = raw.match(/^\[([^\]\n]+)\]\(([^\s)]+)\)$/);
      if (linkMatch) {
        const [, label, rawHref] = linkMatch;
        const checked = isAllowedCmsLinkHref(rawHref);
        if (checked.allowed) {
          tokens.push({
            type: "link",
            label,
            href: checked.href,
            external: checked.external,
          });
        } else {
          tokens.push({ type: "text", text: label });
        }
      } else {
        tokens.push({ type: "text", text: raw });
      }
    }
    lastIndex = index + raw.length;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: "text", text: text.slice(lastIndex) });
  }
  return tokens;
}

/**
 * Foto di dalam isi artikel hanya boleh berasal dari storage Ulemika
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
  // Unggahan baru disajikan dari R2 (assets.ulemika.id/<path>), unggahan
  // lama dari Supabase Storage; keduanya file yang sama di folder blog
  // akun. Tanpa cabang R2, normalisasi saat publish membuang sampul/OG/
  // foto isi yang baru diunggah dan artikel kembali ke gambar kategori.
  if (parsed.origin === DEFAULT_ASSETS_URL) {
    return /^\/account-[0-9a-f-]{36}\/blog\/[A-Za-z0-9._-]+\.(?:jpe?g|png|webp|avif)$/i.test(
      parsed.pathname
    );
  }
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
 * `![alt](url "caption")` photos from Ulemika storage, and paragraph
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
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#>*_-]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const wordCount = cleanWords.length;
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 180));

  return { headings, wordCount, readingMinutes };
}

export type SeoCheckItem = {
  id: string;
  label: string;
  passed: boolean;
  points: number;
  maxPoints: number;
  tip: string;
};

export type ArticleSeoEvaluation = {
  score: number;
  grade: "Sangat Baik" | "Baik" | "Perlu Optimasi";
  checks: SeoCheckItem[];
  stats: {
    wordCount: number;
    readingMinutes: number;
    h2Count: number;
    h3Count: number;
    internalLinks: number;
    externalLinks: number;
    bodyImages: number;
    hasLists: boolean;
  };
};

export function evaluateArticleSeo(article: {
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  seoTitle?: string;
  seoDescription?: string;
  focusKeyword?: string;
  coverAlt?: string;
}): ArticleSeoEvaluation {
  const blocks = parseCmsBlocks(article.body);
  const { headings, wordCount, readingMinutes } = extractArticleStats(article.body);
  const h2Count = headings.filter((h) => h.level === 2).length;
  const h3Count = headings.filter((h) => h.level === 3).length;
  const hasLists = blocks.some(
    (b) => b.type === "ul" || b.type === "ol" || b.type === "blockquote"
  );
  const bodyImages = blocks.filter((b) => b.type === "image");

  let internalLinks = 0;
  let externalLinks = 0;
  for (const block of blocks) {
    const texts =
      block.type === "p" || block.type === "blockquote"
        ? [block.text]
        : block.type === "ul" || block.type === "ol"
          ? block.items
          : [];
    for (const chunk of texts) {
      for (const token of parseInlineCms(chunk)) {
        if (token.type === "link") {
          if (token.external) externalLinks += 1;
          else internalLinks += 1;
        }
      }
    }
  }

  const effectiveTitle = (article.seoTitle || article.title).trim();
  const effectiveDesc = (article.seoDescription || article.excerpt).trim();
  const keyword = (article.focusKeyword ?? "").trim().toLowerCase();
  const slugLower = article.slug.trim().toLowerCase();
  const introText = blocks
    .filter((b): b is Extract<CmsBlock, { type: "p" }> => b.type === "p")
    .slice(0, 2)
    .map((b) => b.text)
    .join(" ")
    .toLowerCase();

  const titleLengthOk = effectiveTitle.length >= 35 && effectiveTitle.length <= 68;
  const descLengthOk = effectiveDesc.length >= 120 && effectiveDesc.length <= 165;
  const keywordSet = keyword.length >= 3;
  const keywordTokens = keyword.split(/\s+/).filter(Boolean);
  const slugTokensMatched =
    keywordSet &&
    keywordTokens.every((t) => slugLower.includes(t.replace(/[^a-z0-9]/g, "")));

  const titleHasKeyword =
    keywordSet && effectiveTitle.toLowerCase().includes(keyword);
  const introHasKeyword = keywordSet && introText.includes(keyword);
  const wordPoints = wordCount >= 500 ? 15 : wordCount >= 300 ? 10 : 0;
  const headingOk = h2Count >= 2;
  const internalLinkOk = internalLinks >= 1;
  const mediaAltOk =
    Boolean((article.coverAlt ?? "").trim()) ||
    bodyImages.some((img) => img.alt.trim().length >= 5);

  const checks: SeoCheckItem[] = [
    {
      id: "title-len",
      label: `Panjang judul SEO ideal (${effectiveTitle.length}/35–68 karakter)`,
      passed: titleLengthOk,
      points: titleLengthOk ? 10 : 0,
      maxPoints: 10,
      tip: "Jaga judul tampil di Google antara 35–68 karakter agar tidak terpotong di hasil pencarian.",
    },
    {
      id: "desc-len",
      label: `Meta description ideal (${effectiveDesc.length}/120–165 karakter)`,
      passed: descLengthOk,
      points: descLengthOk ? 10 : 0,
      maxPoints: 10,
      tip: "Tulis ringkasan atau Meta Description 120–165 karakter yang mengajak calon pengantin mengklik.",
    },
    {
      id: "kw-title",
      label: "Kata kunci target ada di judul",
      passed: titleHasKeyword,
      points: titleHasKeyword ? 10 : 0,
      maxPoints: 10,
      tip: "Isi Focus Keyword lalu pastikan frasa tersebut muncul alami pada judul artikel.",
    },
    {
      id: "kw-slug",
      label: "Kata kunci muncul di URL slug",
      passed: slugTokensMatched,
      points: slugTokensMatched ? 10 : 0,
      maxPoints: 10,
      tip: "Sertakan kata kunci pada slug (mis. /blog/panduan-undangan-digital-minimalis).",
    },
    {
      id: "kw-intro",
      label: "Kata kunci muncul di paragraf pembuka",
      passed: introHasKeyword,
      points: introHasKeyword ? 10 : 0,
      maxPoints: 10,
      tip: "Sebutkan focus keyword pada paragraf pertama atau kedua sebagai penegasan topik.",
    },
    {
      id: "word-count",
      label: `Kedalaman artikel (${wordCount} kata · ${wordCount >= 500 ? "optimal >= 500" : wordCount >= 300 ? "cukup, ideal 500+ kata" : "minimal 300 kata"})`,
      passed: wordCount >= 300,
      points: wordPoints,
      maxPoints: 15,
      tip: "Artikel edukasi 300–500+ kata memberi penjelasan tuntas dan peluang peringkat lebih kuat.",
    },
    {
      id: "headings",
      label: `Struktur subjudul H2 jelas (${h2Count} subjudul)`,
      passed: headingOk,
      points: headingOk ? 10 : 0,
      maxPoints: 10,
      tip: "Gunakan minimal 2 baris awalan '## ' untuk membentuk Daftar Isi otomatis dan hierarki baca.",
    },
    {
      id: "scannable",
      label: "Ada daftar poin, langkah bernomor, atau sorotan",
      passed: hasLists,
      points: hasLists ? 10 : 0,
      maxPoints: 10,
      tip: "Tambahkan daftar ('- ' atau '1. ') atau sorotan ('> ') agar mudah dipindai pembaca dan Google snippet.",
    },
    {
      id: "internal-links",
      label: `Tautan internal ke halaman Ulemika (${internalLinks} tautan)`,
      passed: internalLinkOk,
      points: internalLinkOk ? 10 : 0,
      maxPoints: 10,
      tip: "Sisipkan minimal 1 tautan seperti [lihat katalog tema](/katalog) atau artikel blog terkait.",
    },
    {
      id: "media-alt",
      label: "Alt text gambar sampul atau foto artikel terisi",
      passed: mediaAltOk,
      points: mediaAltOk ? 5 : 0,
      maxPoints: 5,
      tip: "Lengkapi alt text pada gambar sampul atau sisipkan foto isi artikel berdeskripsi jelas.",
    },
  ];

  const score = checks.reduce((sum, item) => sum + item.points, 0);
  const grade: ArticleSeoEvaluation["grade"] =
    score >= 80 ? "Sangat Baik" : score >= 60 ? "Baik" : "Perlu Optimasi";

  return {
    score,
    grade,
    checks,
    stats: {
      wordCount,
      readingMinutes,
      h2Count,
      h3Count,
      internalLinks,
      externalLinks,
      bodyImages: bodyImages.length,
      hasLists,
    },
  };
}

export const EDITORIAL_TEMPLATES = [
  {
    id: "panduan-langkah",
    label: "Panduan Langkah demi Langkah",
    category: "Panduan",
    title: "Cara Menyiapkan Undangan Pernikahan Digital dalam 1 Hari",
    excerpt:
      "Ikuti panduan praktis memilih tema, mengumpulkan data mempelai, hingga menguji link undangan digital sebelum disebar ke tamu.",
    focusKeyword: "undangan pernikahan digital",
    body: [
      "Menyiapkan **undangan pernikahan digital** tidak harus memakan waktu berminggu-minggu jika Anda tahu urutan langkah yang perlu disiapkan sejak awal.",
      "",
      "## 1. Tentukan Gaya Visual dan Tema Undangan",
      "Sesuaikan nuansa warna undangan dengan tema acara atau busana akad dan resepsi. Anda dapat melihat beragam inspirasi desain langsung melalui [katalog tema Ulemika](/katalog).",
      "- Pilih warna dominan agar foto prewedding tampil serasi.",
      "- Perhatikan keterbacaan tipografi di layar ponsel tamu.",
      "",
      "## 2. Kumpulkan Data Mempelai dan Rangkaian Acara",
      "Pastikan nama lengkap, gelar orang tua, jam acara, dan titik Google Maps sudah diverifikasi kedua keluarga sebelum masuk tahap penyusunan.",
      "### Daftar Data Wajib Dicek",
      "1. Nama lengkap & nama panggilan kedua mempelai.",
      "2. Alamat lengkap lokasi serta tautan pin peta akurat.",
      "3. Rekening amplop digital atau QRIS beserta nama pemilik rekening.",
      "",
      "> Tips editorial: selalu uji coba kirim link undangan ke keluarga terdekat terlebih dahulu untuk memeriksa penulisan nama dan tampilan RSVP.",
      "",
      "## 3. Bagikan Tautan dengan Nama Tamu Terpersonalisasi",
      "Gunakan tautan khusus per nama tamu agar penerima merasa dihormati saat membuka sampul undangan. Jika membutuhkan bantuan konsultasi desain, tim kami siap membantu lewat [halaman kontak Ulemika](/contact-us).",
    ].join("\n"),
  },
  {
    id: "checklist-acara",
    label: "Checklist Persiapan Pernikahan",
    category: "Persiapan Acara",
    title: "Checklist Data Wajib Sebelum Membuat Undangan Online",
    excerpt:
      "Daftar lengkap data mempelai, jadwal acara, peta lokasi, dan galeri foto agar proses pembuatan undangan online selesai tanpa revisi berulang.",
    focusKeyword: "undangan online",
    body: [
      "Sebelum memesan atau menyusun **undangan online**, menyiapkan seluruh materi dalam satu folder akan mempercepat proses hingga dua kali lipat.",
      "",
      "## Mengapa Checklist Materi Penting",
      "Tanpa daftar terstruktur, detail kecil seperti ejaan gelar orang tua atau jam acara sering terlewat dan baru terlihat saat tautan sudah telanjur dibagikan.",
      "",
      "## Checklist Lengkap Data Pengantin",
      "1. Nama lengkap beserta gelar akademik atau adat sesuai keinginan keluarga.",
      "2. Tanggal, waktu mulai-selesai, dan zona waktu acara (WIB/WITA/WIT).",
      "3. Tautan Google Maps yang sudah diuji rute menuju gedung atau kediaman.",
      "4. Daftar foto resolusi tinggi ukuran seragam untuk galeri dan sampul.",
      "",
      "## Fitur Pendukung RSVP & Amplop Digital",
      "- Aktifkan konfirmasi kehadiran agar estimasi konsumsi dan kursi lebih terukur.",
      "- Cantumkan nomor rekening atau QRIS yang jelas beserta alamat pengiriman kado fisik bila diperlukan.",
      "",
      "> Mulai jelajahi desain yang paling cocok untuk acaramu di [halaman katalog tema](/katalog).",
    ].join("\n"),
  },
  {
    id: "inspirasi-desain",
    label: "Tips Desain & Etika Tamu",
    category: "Tips Desain",
    title: "Memilih Tema Undangan Digital Sesuai Konsep Pernikahan",
    excerpt:
      "Panduan mencocokkan karakter desain minimalis, adat nusantara, atau elegan dengan konsep acara dan preferensi tamu undangan.",
    focusKeyword: "tema undangan digital",
    body: [
      "Memilih **tema undangan digital** bukan hanya soal selera warna, melainkan juga kenyamanan tamu dari berbagai rentang usia saat membaca detail acara.",
      "",
      "## Kenali Karakter 3 Gaya Tema Terpopuler",
      "### 1. Minimalis & Editorial",
      "Menonjolkan ruang putih lega, tipografi bersih, dan fokus kuat pada jadwal serta tombol peta.",
      "### 2. Adat Nusantara & Klasik",
      "Cocok untuk acara dengan prosesi tradisional seperti Jawa, Minang, Sunda, atau Bali karena menghadirkan ornamen khas yang hangat.",
      "",
      "## Cara Menjaga Undangan Tetap Ringan di Ponsel Tamu",
      "- Gunakan foto yang sudah terkompresi agar terbuka cepat di jaringan seluler.",
      "- Hindari teks terlalu panjang di sampul awal agar nama tamu dan tanggal langsung terbaca.",
      "",
      "> Bandingkan tampilan desktop dan mobile tiap tema sebelum memilih di [katalog Ulemika](/katalog), atau pelajari peluang kerja sama WO di [program mitra vendor](/vendor).",
    ].join("\n"),
  },
] as const;

// Implementasi di modul kecil `json-ld.ts` (Lighthouse Tahap 5);
// re-export menjaga import lama.
export { serializeJsonLd } from "./json-ld.ts";
