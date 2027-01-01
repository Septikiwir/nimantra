import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  DEMO_MEDIA_CONSENT_TEXT,
  applicableDemoMediaSlots,
  applyDemoMedia,
  demoSourceInvitationSummary,
  extractInvitationDemoMedia,
  isAllowedDemoMediaUrl,
  isEligibleDemoSourceInvitation,
  normalizeDemoMediaMap,
  stripDemoMediaSource,
  validateDemoMediaCopyRequest,
} from "../lib/demo-media.ts";
import { normalizeLandingContent } from "../lib/landing-content.ts";
import { imagePreset } from "../lib/media-limits.ts";
import type { InvitationData } from "../lib/invitation-data.ts";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const ACCOUNT = "account-123e4567-e89b-12d3-a456-426614174000";
const img = (name: string) =>
  `https://assets.ulemika.id/${ACCOUNT}/demo/${name}.webp`;
const vid = (name: string) =>
  `https://assets.ulemika.id/${ACCOUNT}/demo/${name}.mp4`;
const aud = (name: string) =>
  `https://assets.ulemika.id/${ACCOUNT}/demo/${name}.m4a`;

function dummyInvitation(): InvitationData {
  return {
    couple: {
      bride: {
        shortName: "Alya",
        fullName: "Alya Contoh",
        parents: { father: "Bapak Contoh", mother: "Ibu Contoh" },
        instagram: { username: "", url: "" },
        photo: "/bawaan/bride.webp",
      },
      groom: {
        shortName: "Bima",
        fullName: "Bima Contoh",
        parents: { father: "Bapak Contoh", mother: "Ibu Contoh" },
        instagram: { username: "", url: "" },
        photo: "/bawaan/groom.webp",
      },
    },
    event: {
      date: "2027-02-14",
      displayDate: "14 Februari 2027",
      day: "Minggu",
      locationName: "Gedung Contoh",
      locationCity: "Kota Contoh",
      mapsUrl: "",
      akad: { time: "08.00 WIB" },
      resepsi: { time: "11.00 WIB" },
      livestream: { time: "08.00 WIB", url: "" },
    },
    media: {
      music: "/bawaan/music.m4a",
      heroVideo: "/bawaan/hero.mp4",
      logo: "",
      openingPhoto: "/bawaan/opening.webp",
      galleryVideo: "/bawaan/gallery.mp4",
      quote: { text: "Doa bawaan", ref: "QS. Ar-Rum: 21", background: "/bawaan/doa.webp" },
      story: [
        { src: "/bawaan/1.webp", subtitle: "Bab satu bawaan" },
        { src: "/bawaan/2.webp", subtitle: "Bab dua bawaan" },
      ],
      gallery: [{ src: "/bawaan/g1.webp", isLandscape: true }],
    },
    payment: [],
  };
}

test("slot kosong fallback bawaan dan override hanya slot terisi", () => {
  const data = dummyInvitation();
  assert.equal(applyDemoMedia(data, "sogan-keraton", undefined), data);
  assert.equal(applyDemoMedia(data, "sogan-keraton", {}), data);

  const applied = applyDemoMedia(data, "sogan-keraton", {
    openingPhoto: img("sampul"),
    music: aud("lagu"),
    story: ["", img("kisah-2")],
  });
  assert.equal(applied.media.openingPhoto, img("sampul"));
  assert.equal(applied.media.music, aud("lagu"));
  // Slot lain tetap bawaan, teks kisah tidak berubah.
  assert.equal(applied.couple.bride.photo, "/bawaan/bride.webp");
  assert.equal(applied.media.story[0].src, "/bawaan/1.webp");
  assert.equal(applied.media.story[1].src, img("kisah-2"));
  assert.equal(applied.media.story[1].subtitle, "Bab dua bawaan");
  assert.deepEqual(applied.media.gallery, data.media.gallery);
});

test("V1 dan V4 ikut bisa diedit media demonya", () => {
  for (const theme of ["v1", "v4"]) {
    assert.ok(applicableDemoMediaSlots(theme).includes("openingPhoto"));
    assert.ok(applicableDemoMediaSlots(theme).includes("heroVideo"));
    const normalized = normalizeDemoMediaMap({
      [theme]: { openingPhoto: img(`${theme}-sampul`), heroVideo: vid(`${theme}-hero`) },
    });
    assert.equal(normalized[theme]?.openingPhoto, img(`${theme}-sampul`));
    assert.equal(normalized[theme]?.heroVideo, vid(`${theme}-hero`));
  }
});

test("tema tanpa foto hanya musik dan tetap tanpa foto", () => {
  for (const theme of ["monogram-sakinah", "ilustrasi-berdua"]) {
    assert.deepEqual(applicableDemoMediaSlots(theme), ["music"]);
    const normalized = normalizeDemoMediaMap({
      [theme]: {
        openingPhoto: img("tidak-boleh"),
        bridePhoto: img("tidak-boleh-2"),
        gallery: [{ src: img("tidak-boleh-3"), isLandscape: false }],
        music: aud("musik-baru"),
      },
    });
    assert.deepEqual(normalized[theme], { music: aud("musik-baru") });

    const data = dummyInvitation();
    data.couple.bride.photo = "";
    data.media.openingPhoto = "";
    const applied = applyDemoMedia(data, theme, {
      openingPhoto: img("tidak-boleh"),
      music: aud("musik-baru"),
    });
    assert.equal(applied.media.openingPhoto, "");
    assert.equal(applied.couple.bride.photo, "");
    assert.equal(applied.media.music, aud("musik-baru"));
  }
});

test("video hanya kategori Sinematik Video", () => {
  assert.ok(applicableDemoMediaSlots("lengkung-krem").includes("galleryVideo"));
  assert.ok(!applicableDemoMediaSlots("sogan-keraton").includes("heroVideo"));
  assert.ok(!applicableDemoMediaSlots("noir-sinematik").includes("heroVideo"));
  const normalized = normalizeDemoMediaMap({
    "sogan-keraton": { heroVideo: vid("video-asing-tema"), music: aud("lagu") },
  });
  assert.equal(normalized["sogan-keraton"]?.heroVideo, undefined);
  assert.equal(normalized["sogan-keraton"]?.music, aud("lagu"));
});

test("normalisasi menolak URL asing dan folder selain demo", () => {
  assert.equal(isAllowedDemoMediaUrl(img("ok"), "image"), true);
  assert.equal(
    isAllowedDemoMediaUrl("https://contoh.com/foto.webp", "image"),
    false
  );
  // Folder undangan pelanggan tidak boleh ditunjuk langsung.
  assert.equal(
    isAllowedDemoMediaUrl(
      "https://assets.ulemika.id/fizah-hanif/gallery/1.webp",
      "image"
    ),
    false
  );
  assert.equal(
    isAllowedDemoMediaUrl(
      `https://assets.ulemika.id/${ACCOUNT}/blog/foto.webp`,
      "image"
    ),
    false
  );
  // Ekstensi harus sesuai jenis slot.
  assert.equal(isAllowedDemoMediaUrl(vid("salah-slot"), "image"), false);
  assert.equal(isAllowedDemoMediaUrl(img("salah-slot"), "video"), false);

  const normalized = normalizeDemoMediaMap({
    "tema-tidak-ada": { openingPhoto: img("x") },
    v1: {
      openingPhoto: "https://contoh.com/sampul.webp",
      bridePhoto: img("bride"),
      gallery: [
        { src: img("g1"), isLandscape: true },
        { src: img("g1"), isLandscape: false },
        "https://contoh.com/g2.webp",
      ],
    },
  });
  assert.equal(normalized["tema-tidak-ada"], undefined);
  assert.equal(normalized.v1?.openingPhoto, undefined);
  assert.equal(normalized.v1?.bridePhoto, img("bride"));
  assert.deepEqual(normalized.v1?.gallery, [
    { src: img("g1"), isLandscape: true },
  ]);
});

test("dokumen CMS lama tanpa demoMedia tetap sah dan kosong", () => {
  const content = normalizeLandingContent({ hero: { title: "Judul" } });
  assert.deepEqual(content.demoMedia, {});
  const withMedia = normalizeLandingContent({
    demoMedia: { v4: { music: aud("v4-lagu") } },
  });
  assert.equal(withMedia.demoMedia.v4?.music, aud("v4-lagu"));
});

test("metadata sumber dibuang dari dokumen terbit", () => {
  const map = normalizeDemoMediaMap({
    v1: {
      openingPhoto: img("sampul"),
      source: {
        slug: "undangan-pelanggan",
        copiedAt: "2027-01-01T10:00:00.000Z",
        copiedBy: "admin@ulemika.id",
        slots: ["openingPhoto"],
      },
    },
  });
  assert.equal(map.v1?.source?.slug, "undangan-pelanggan");
  const published = stripDemoMediaSource(map);
  assert.equal(published.v1?.openingPhoto, img("sampul"));
  assert.equal(published.v1?.source, undefined);
  assert.equal(JSON.stringify(published).includes("undangan-pelanggan"), false);
});

test("pemilih hanya menerima undangan aktif terbit", () => {
  const now = new Date("2027-01-01T00:00:00.000Z");
  const base = {
    slug: "contoh-aktif",
    template_version: "v1",
    is_active: true,
    deleted_at: null,
    entitlement_type: "personal_package",
    expires_at: null,
  };
  assert.equal(isEligibleDemoSourceInvitation(base, now), true);
  assert.equal(
    isEligibleDemoSourceInvitation({ ...base, is_active: false }, now),
    false
  );
  assert.equal(
    isEligibleDemoSourceInvitation(
      { ...base, deleted_at: "2026-12-01T00:00:00.000Z" },
      now
    ),
    false
  );
  assert.equal(
    isEligibleDemoSourceInvitation({ ...base, entitlement_type: "trial" }, now),
    false
  );
  assert.equal(
    isEligibleDemoSourceInvitation(
      { ...base, expires_at: "2026-12-31T00:00:00.000Z" },
      now
    ),
    false
  );
});

test("ringkasan dan ekstraksi pemilih tidak memuat field sensitif", () => {
  const summary = demoSourceInvitationSummary({
    slug: "contoh-aktif",
    template_version: "v1",
    is_active: true,
    bride_name: "Alya",
    groom_name: "Bima",
  });
  assert.deepEqual(Object.keys(summary).sort(), [
    "brideName",
    "groomName",
    "slug",
    "status",
    "templateVersion",
  ]);

  const extracted = extractInvitationDemoMedia({
    couple: {
      bride: { shortName: "Alya", photo: "https://assets.ulemika.id/a/bride.webp", instagram: { username: "rahasia" } },
      groom: { shortName: "Bima", photo: "https://assets.ulemika.id/a/groom.webp" },
    },
    event: { locationName: "Alamat rahasia", mapsUrl: "https://maps.example/rahasia" },
    media: {
      openingPhoto: "https://assets.ulemika.id/a/opening.webp",
      music: "https://assets.ulemika.id/a/music.m4a",
      quote: { text: "Teks doa", background: "https://assets.ulemika.id/a/doa.webp" },
      gallery: [{ src: "https://assets.ulemika.id/a/g1.webp", isLandscape: true }],
      story: [{ src: "https://assets.ulemika.id/a/s1.webp", subtitle: "Cerita pribadi" }],
    },
    payment: [{ bank: "Bank Rahasia", accountNumber: "1234567890", address: "Jalan Rahasia" }],
    contact: { whatsapp: "6281234567890", email: "rahasia@example.com" },
  });
  const serialized = JSON.stringify(extracted);
  for (const secret of [
    "1234567890",
    "Bank Rahasia",
    "Jalan Rahasia",
    "Alamat rahasia",
    "rahasia@example.com",
    "Cerita pribadi",
    "rahasia",
  ]) {
    assert.equal(serialized.includes(secret), false, `bocor: ${secret}`);
  }
  assert.equal(extracted.openingPhoto, "https://assets.ulemika.id/a/opening.webp");
  assert.equal(extracted.gallery.length, 1);
});

test("salin tanpa konfirmasi izin ditolak", () => {
  const withoutConsent = validateDemoMediaCopyRequest({
    slug: "contoh-aktif",
    theme: "v1",
    slots: ["openingPhoto"],
  });
  assert.equal(withoutConsent.ok, false);
  const consentFalse = validateDemoMediaCopyRequest({
    slug: "contoh-aktif",
    theme: "v1",
    slots: ["openingPhoto"],
    consent: false,
  });
  assert.equal(consentFalse.ok, false);
  const ok = validateDemoMediaCopyRequest({
    slug: "contoh-aktif",
    theme: "monogram-sakinah",
    slots: ["openingPhoto", "music"],
    consent: true,
  });
  assert.deepEqual(ok, {
    ok: true,
    slug: "contoh-aktif",
    theme: "monogram-sakinah",
    slots: ["music"],
  });
  assert.match(DEMO_MEDIA_CONSENT_TEXT, /izin pemilik undangan/);
});

test("preset kompresi folder demo sama dengan slot setara", () => {
  assert.deepEqual(imagePreset("demo", "bridePhoto-1"), imagePreset("couple", "bridePhoto"));
  assert.deepEqual(imagePreset("demo", "gallery-1"), imagePreset("gallery", "gallery_1"));
  assert.deepEqual(imagePreset("demo", "quoteBackground-1"), imagePreset("quote", "quoteBackground"));
  assert.deepEqual(imagePreset("demo", "openingPhoto-1"), imagePreset("media", "openingPhoto"));
});

test("endpoint pemilih khusus admin utama dan menyalin ke folder demo + draf", () => {
  const route = read("app/api/admin/landing/demo-media/route.ts");
  // GET daftar/detail dan POST salin sama-sama requireSuperAdmin.
  assert.equal((route.match(/requireSuperAdmin\(request\)/g) ?? []).length, 2);
  assert.doesNotMatch(route, /requireWebsiteOrSuperAdmin|requireAccount\(/);
  assert.match(route, /validateDemoMediaCopyRequest/);
  assert.match(route, /account-\$\{adminUserId\}\/demo\//);
  assert.match(route, /landing_content_drafts/);
  // Query daftar/detail tidak mengambil field sensitif.
  assert.doesNotMatch(
    route,
    /accountNumber|whatsapp|owner_id|guest|rsvp|payment/i
  );

  const panel = read("app/admin/landing/DemoMediaPanel.tsx");
  assert.match(panel, /DEMO_MEDIA_CONSENT_TEXT/);
  assert.match(panel, /disabled=\{!consent \|\| checkedSlots\.size === 0/);
  assert.match(panel, /Ambil dari undangan aktif/);
  assert.match(panel, /Kembalikan ke bawaan/);

  const upload = read("app/api/upload/route.ts");
  assert.match(upload, /"demo"/);
  assert.match(upload, /isDemoUpload && !canManageWebsiteContent/);

  const cmsPages = read("lib/landing-cms-pages.ts");
  assert.match(cmsPages, /id: "media-demo"/);
});

test("Media Demo memakai pola form buat/edit undangan, bukan kotak sendiri", () => {
  const panel = read("app/admin/landing/DemoMediaPanel.tsx");
  // Acuan persis form undangan: nav bagian, accordion FormSection,
  // layout form + pratinjau HP, grid aset, dan file-input dashed.
  assert.match(panel, /from "\.\.\/FormAccordion"/);
  assert.match(panel, /admin-form-page/);
  assert.match(panel, /admin-form-nav/);
  assert.match(panel, /admin-form-layout/);
  assert.match(panel, /admin-form-main/);
  assert.match(panel, /admin-form-body/);
  assert.match(panel, /<FormSection/);
  assert.match(panel, /title="Tema Demo"/);
  assert.match(panel, /title="Berkas Aset"/);
  assert.match(panel, /title="Galeri"/);
  assert.match(panel, /title="Kisah Cinta"/);
  assert.match(panel, /title="Ambil dari Undangan Aktif"/);
  assert.match(panel, /admin-asset-grid/);
  assert.match(panel, /admin-file-input/);
  assert.match(panel, /admin-preview-toggle/);
  assert.match(panel, /admin-preview-phone/);
  assert.match(panel, /admin-preview-screen/);
  assert.match(panel, /Pratinjau Langsung/);
  assert.match(panel, /admin-delete-btn/);
  assert.match(panel, /admin-story-title/);
  // Kotak inline buatan sendiri yang membuat tampilannya asing hilang.
  assert.doesNotMatch(panel, /boxStyle|thumbStyle|#fbfcfe/);
});

test("Media Demo tanpa card luar berlapis, seperti form buat/edit undangan", () => {
  const page = read("app/admin/landing/page.tsx");
  // Form buat/edit undangan: header polos, nav bagian, lalu FormSection
  // (admin-card) langsung — tidak ada card yang membungkus card lain.
  // Section CMS adalah admin-card, jadi panel Media Demo tidak boleh
  // dibungkus Section; headernya polos dan panel langsung di bawahnya.
  assert.doesNotMatch(page, /<Section[^>]*id="media-demo-editor"/);
  assert.doesNotMatch(page, /title="Media Demo per Tema"/);
  assert.match(page, /id="media-demo-editor"/);
  // Judul "Media Demo per Tema" + badge + deskripsi di atas panel dihapus
  // atas permintaan pemilik; label nav bagian CMS tetap ada.
  const editorBlock = page.slice(page.indexOf('id="media-demo-editor"'));
  assert.doesNotMatch(editorBlock, /Media Demo per Tema/);
  assert.doesNotMatch(page, /Foto, video, dan musik demo tiap tema/);
  const editorAt = page.indexOf('id="media-demo-editor"');
  const panelAt = page.indexOf("<DemoMediaPanel", editorAt);
  assert.ok(editorAt >= 0 && panelAt > editorAt);
  // Di antara pembungkus editor dan panel tidak ada card/judul.
  assert.doesNotMatch(page.slice(editorAt, panelAt), /admin-card|<Section|<header/);
  const panel = read("app/admin/landing/DemoMediaPanel.tsx");
  assert.doesNotMatch(panel, /Ganti foto, video, dan musik demo per tema/);
  // Label field Berkas Aset singkat dan satu baris (tidak wrap).
  const lib = read("lib/demo-media.ts");
  for (const label of ["Sampul", "Wanita", "Pria", "Latar Doa", "Video Hero", "Video Galeri", "Musik"]) {
    assert.match(lib, new RegExp(`label: "${label}"`));
  }
  assert.doesNotMatch(lib, /Foto sampul \/ pembuka|Foto mempelai|Video hero \/ latar/);
  assert.match(panel, /whiteSpace: "nowrap"/);
});
