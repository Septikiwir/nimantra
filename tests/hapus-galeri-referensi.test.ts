import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  contentReferencesDeletedPath,
  removeGalleryBySrc,
  stripMediaReferences,
} from "../lib/media-references.ts";

// Regresi Foto #15 raymond-lusi (2026-12-28): file terhapus permanen
// dari Supabase + R2, tetapi URL-nya masih tercantum di galeri
// tersimpan. Hapus file, hapus referensi tersimpan, dan simpan form
// basi tidak boleh menghidupkan referensi itu lagi.

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const DELETED_PATH =
  "raymond-lusi/gallery/1798429381052-1438c559-e4d4-44db-a3e9-4d24f35bab89.webp";
const DELETED_URL = `https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/${DELETED_PATH}`;
const DELETED_ASSETS_URL = `https://assets.ulemika.id/${DELETED_PATH}`;
const KEPT_URL =
  "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery_1.jpeg";

test("strip referensi membuang item galeri/kisah dan mengosongkan skalar", () => {
  const content = {
    media: {
      gallery: [
        { src: KEPT_URL, isLandscape: false },
        { src: DELETED_URL, isLandscape: false },
        DELETED_ASSETS_URL,
        "https://example.com/eksternal.jpg",
      ],
      story: [{ src: DELETED_URL, subtitle: "hilang" }],
      music: DELETED_URL,
      openingPhoto: KEPT_URL,
    },
  };
  const cleaned = stripMediaReferences(content, new Set([DELETED_PATH]));
  assert.deepEqual(cleaned.media.gallery, [
    { src: KEPT_URL, isLandscape: false },
    "https://example.com/eksternal.jpg",
  ]);
  assert.deepEqual(cleaned.media.story, []);
  assert.equal(cleaned.media.music, "");
  assert.equal(cleaned.media.openingPhoto, KEPT_URL);
  // Konten asal tidak dimutasi dan deteksi referensi bekerja.
  assert.equal(content.media.gallery.length, 4);
  assert.equal(
    contentReferencesDeletedPath(content, new Set([DELETED_PATH])),
    true
  );
  assert.equal(
    contentReferencesDeletedPath(cleaned, new Set([DELETED_PATH])),
    false
  );
  // Idempoten: membersihkan dua kali hasil sama.
  assert.deepEqual(
    stripMediaReferences(cleaned, new Set([DELETED_PATH])),
    cleaned
  );
  assert.equal(stripMediaReferences(content, new Set()), content);
});

test("lepas item galeri berdasarkan src, bukan indeks bergeser", () => {
  const gallery = [
    { src: "a", isLandscape: false },
    { src: DELETED_URL, isLandscape: true },
    { src: "c", isLandscape: false },
  ];
  assert.deepEqual(
    removeGalleryBySrc(gallery, DELETED_URL).map((g) => g.src),
    ["a", "c"]
  );
  assert.equal(removeGalleryBySrc(gallery, "tidak-ada").length, 3);
});

test("server membersihkan referensi saat hapus dan saat simpan", () => {
  const upload = read("app/api/upload/route.ts");
  assert.match(upload, /stripStoredMediaReference\(auth\.supabase, path\)/);
  assert.match(upload, /alreadyDeleted: true/);
  assert.match(upload, /cleanStoredReference/);
  for (const route of [
    "app/api/invitations/route.ts",
    "app/api/invitations/[id]/route.ts",
  ]) {
    assert.match(read(route), /stripDeletedStorageReferences\(/);
  }
  const server = read("lib/server-media-references.ts");
  assert.match(server, /eq\("status", "deleted"\)/);
  assert.match(server, /stripMediaReferences\(content, deleted\)/);
});

test("form edit dan buat mengunci simpan selama hapus berjalan", () => {
  for (const page of [
    "app/admin/edit/[slug]/page.tsx",
    "app/admin/new/page.tsx",
  ]) {
    const source = read(page);
    assert.match(source, /deletingGallerySrc/);
    assert.match(source, /removeGalleryBySrc\(prev, target\.src\)/);
    assert.match(source, /deletingGallerySrc !== null/);
    assert.doesNotMatch(source, /prev\.filter\(\(_, i\) => i !== idx\)/);
  }
});
