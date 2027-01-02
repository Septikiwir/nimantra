import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Kuota Image Transformations Vercel dihitung per varian unik
// (sumber x lebar x kualitas x format). Test ini mengunci tahap 1+2
// audit 2 Jan 2027 agar varian tidak meledak lagi.
test("optimizer satu format WebP dan lebar dipersempit", () => {
  const config = read("next.config.ts");
  assert.match(config, /formats: \["image\/webp"\]/);
  assert.doesNotMatch(config, /image\/avif/);
  assert.match(config, /deviceSizes: \[640, 828, 1080, 1440\]/);
  assert.match(config, /imageSizes: \[96, 256, 384\]/);
});

test("cover orbit dan kontak disajikan langsung tanpa optimizer", () => {
  const orbit = read("app/HeroOrbitStatic.tsx");
  assert.match(orbit, /orbit-covers/);
  assert.match(orbit, /unoptimized/);
  const kontak = read("app/kontak/CoverRotator.tsx");
  assert.equal(kontak.match(/unoptimized/g)?.length, 3);
});

test("ampersand 20 tema versi-baru tanpa optimizer", () => {
  const bodies = [
    "Ulos", "Hong", "Noir", "Angin", "Pucuk", "Sogan", "Surat", "Kapel",
    "Pastel", "Mihrab", "Sakinah", "Kamboja", "Songket", "Beludru",
    "Priangan", "Terakota", "Ilustrasi", "Editorial", "TamanKaca",
    "TamanSage",
  ];
  assert.equal(bodies.length, 20);
  for (const body of bodies) {
    const source = read(`components/templates/${body}Body.tsx`);
    assert.match(source, /width=\{420\}[\s\S]{0,80}unoptimized/, body);
  }
});

test("fill V1/V4 punya sizes sesuai slot tampil", () => {
  for (const file of ["components/TemplateV1.tsx", "components/TemplateV4.tsx"]) {
    const source = read(file);
    assert.match(source, /story-img/);
    assert.match(source, /sizes="\(max-width: 430px\) 100vw, 430px"/, file);
    assert.match(source, /sizes="100px"/, file);
    assert.match(
      source,
      /sizes="\(max-width: 1000px\) 100vw, 1000px"/,
      file
    );
    assert.doesNotMatch(source, /sizes="100vw"/, file);
  }
});
