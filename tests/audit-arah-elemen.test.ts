import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

// Arah native aset corner-cut tiap template (massa ornamen di sudut mana),
// diaudit visual 2026-12-25. Transform class sudut harus menaruh massa
// di sudut penempatan dan sulur menjalar masuk sepanjang tepi, bukan
// massa masuk ke tengah menimpa judul (kasus Editorial Gading).
type Native = "TL" | "TR" | "BL" | "BR" | "W" | "tegak";

const BODY_NATIVE: Record<string, Native> = {
  soganBody: "TR",
  anginBody: "BL",
  editorialBody: "W",
  prianganBody: "BL",
  kambojaBody: "BL",
  pucukBody: "TL",
  songketBody: "BR",
  sakinahBody: "TL",
  hongBody: "TL",
  ulosBody: "TR",
  mihrabBody: "TR",
  suratBody: "BL",
  kapelBody: "TL",
  ilustrasiBody: "TR",
  tamanSageBody: "BL",
  noirBody: "TR",
  beludruBody: "TL",
  pastelBody: "TL",
  tamanKacaBody: "TR",
  terakotaBody: "tegak",
};

// Transform yang benar per sudut penempatan untuk tiap arah native.
// null = tanpa transform.
const EXPECTED: Record<Native, Record<string, string | null>> = {
  TL: { TL: null, TRDark: "scaleX(-1)", SmallTR: "scaleX(-1)", BLDark: "scaleY(-1)", BL: "scaleY(-1)", InBR: "rotate(180deg)" },
  TR: { TL: "scaleX(-1)", TRDark: null, SmallTR: null, BLDark: "rotate(180deg)", BL: "rotate(180deg)", InBR: "scaleY(-1)" },
  BL: { TL: "scaleY(-1)", TRDark: "rotate(180deg)", SmallTR: "rotate(180deg)", BLDark: null, BL: null, InBR: "scaleX(-1)" },
  BR: { TL: "rotate(180deg)", TRDark: "scaleY(-1)", SmallTR: "scaleY(-1)", BLDark: "scaleX(-1)", BL: "scaleX(-1)", InBR: null },
  // Massa di tepi barat, sulur ke timur (Editorial): sama seperti TL.
  W: { TL: null, TRDark: "scaleX(-1)", SmallTR: "scaleX(-1)", BLDark: "scaleY(-1)", BL: "scaleY(-1)", InBR: "rotate(180deg)" },
  // Buket berpot tegak (Terakota): jangan pernah flip vertikal (pot terbalik).
  tegak: { TL: "scaleX(-1)", TRDark: null, SmallTR: null, BLDark: "scaleX(-1)", BL: "scaleX(-1)", InBR: null },
};

function classTransform(css: string, suffix: string): string | null | undefined {
  // Hanya blok selector tunggal .elemXxxSuffix { ... } / .cardXxxSuffix { ... },
  // bukan blok grup (selector diakhiri koma).
  const re = new RegExp(`^\\.(?:elem|card)[A-Za-z]+${suffix} \\{([^}]*)\\}`, "gm");
  const blocks = [...css.matchAll(re)].map((x) => x[1]);
  const body = blocks.find((b) => b.includes("url("));
  if (!body) return undefined;
  const m = [null, body] as unknown as RegExpMatchArray;
  const t = m[1].match(/transform:\s*([^;]+);/);
  if (!t || t[1].trim() === "none") return null;
  const v = t[1].trim();
  return v === "scale(-1, -1)" ? "rotate(180deg)" : v;
}

test("audit arah elemen: transform sudut Body sesuai arah native aset", () => {
  for (const [file, native] of Object.entries(BODY_NATIVE)) {
    const css = read(`components/templates/${file}.module.css`);
    for (const [suffix, expected] of Object.entries(EXPECTED[native])) {
      assert.equal(
        classTransform(css, suffix),
        expected,
        `${file} *${suffix} (native ${native}) harus ${expected ?? "tanpa transform"}`
      );
    }
  }
});

test("audit arah elemen: foreground Scene sesuai arah native aset", () => {
  const sceneNative: Record<string, Native> = {
    beludru: "TL", hong: "TL", ilustrasi: "TR", kamboja: "BL",
    kapel: "TL", mihrab: "TR", noir: "TR", pastel: "TL",
    priangan: "BL", pucuk: "TL", sage: "BL", sakinah: "TL",
    songket: "BR", surat: "BL", tamanKaca: "TR", terakota: "tegak",
    ulos: "TR",
  };
  const cornerOf: Record<string, string> = {
    fgTL: "TL", fgTR: "TRDark", fgBL: "BL", fgBR: "InBR",
  };
  for (const [file, native] of Object.entries(sceneNative)) {
    const css = read(`components/templates/${file}.module.css`);
    for (const [cls, suffix] of Object.entries(cornerOf)) {
      const m = css.match(new RegExp(`^\\.${cls} \\{([^}]*)\\}`, "m"));
      assert.ok(m, `${file} .${cls} ada`);
      const t = m[1].match(/transform:\s*([^;]+);/);
      const raw = t ? t[1].trim() : null;
      const actual = raw === "scale(-1, -1)" ? "rotate(180deg)" : raw;
      assert.equal(actual, EXPECTED[native][suffix], `${file} .${cls} (native ${native})`);
    }
  }
});

test("audit arah elemen: Editorial tidak lagi menimpa judul", () => {
  const css = read("components/templates/editorialBody.module.css");
  const tr = css.match(/^\.elemFloralTRDark \{([^}]*)\}/m);
  assert.ok(tr);
  assert.match(tr[1], /transform: scaleX\(-1\)/);
  assert.match(tr[1], /width: 140px/);
});
