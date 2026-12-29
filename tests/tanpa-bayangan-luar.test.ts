import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { TEMPLATE_IDS } from "../lib/templates.ts";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const exists = (path: string) =>
  existsSync(new URL(`../${path}`, import.meta.url));

const BODY_CSS = [
  "anginBody", "beludruBody", "editorialBody", "hongBody",
  "ilustrasiBody", "kambojaBody", "kapelBody", "mihrabBody",
  "noirBody", "pastelBody", "prianganBody", "pucukBody",
  "sakinahBody", "soganBody", "songketBody", "suratBody",
  "tamanKacaBody", "tamanSageBody", "terakotaBody", "ulosBody",
];

// Arahan user 2026-12-26: semua 22 template tampil tanpa bayangan luar pada
// kolom 430px dan menyatu mulus di atas video penuh (V1/V4) maupun latar
// gulir penuh di desktop, tanpa mengganggu kartu katalog 390x694 maupun
// pratinjau ponsel admin.
test("DemoInvitation dan V1/V4 bebas bayangan luar serta transparan di atas video penuh", () => {
  const catalog = read("app/CatalogPreview.tsx");
  const demoSection = catalog.slice(
    catalog.indexOf("export function DemoInvitation"),
    catalog.indexOf("role=\"note\"")
  );
  assert.doesNotMatch(
    demoSection,
    /boxShadow/,
    "pembungkus kolom 430px DemoInvitation tidak boleh memakai boxShadow"
  );
  assert.match(demoSection, /position:\s*"relative",\s*zIndex:\s*0/);

  const globals = read("app/globals.css") + read("app/template.css");
  const mainBlock = globals.match(/main\s*\{([^}]*)\}/);
  assert.ok(mainBlock, "aturan main globals.css harus ada");
  assert.match(mainBlock[1], /background:\s*transparent/);
  assert.doesNotMatch(mainBlock[1], /box-shadow/);
  assert.match(globals, /\.fixed-bg-video\s*\{[^}]*position:\s*fixed;[^}]*width:\s*100vw;[^}]*height:\s*100vh;/);

  for (const path of [
    "components/TemplateV1.tsx",
    "components/TemplateV4.tsx",
    "app/fizah-hanif/page.tsx",
  ]) {
    assert.ok(read(path).includes('className="fixed-bg-video"'), `${path} harus merender .fixed-bg-video`);
  }
});

test("semua 25 template baru punya latar desktop mulus tanpa bayangan luar", () => {
  const sinematikIds = ["lengkung-krem", "kelabu-bokeh", "atelier-zaitun", "galeri-monokrom", "panggung-noir"];
  const newIds = TEMPLATE_IDS.filter((id) => id !== "v1" && id !== "v4" && !sinematikIds.includes(id));
  assert.equal(newIds.length, 20);
  // 5 Sinematik Video: latar desktop dari token tema sendiri, tanpa aset backdrop.
  const sinematikCss = read("components/templates/sinematik.module.css");
  assert.match(sinematikCss, /@media \(min-width: 431px\)[\s\S]*?\.root::before \{[^}]*position: fixed;[^}]*background: var\(--bg\);/);
  assert.doesNotMatch(sinematikCss, /\.root \{[^}]*box-shadow/);
  for (const id of newIds) {
    assert.ok(
      exists(`public/templates/${id}/scroll-backdrop.webp`),
      `aset scroll-backdrop.webp hilang untuk ${id}`
    );
  }

  const engine = read("components/templates/InvitationEngine.tsx");
  assert.ok(
    engine.includes("className={styles.desktopBackdrop}"),
    "InvitationEngine harus merender styles.desktopBackdrop"
  );
  assert.ok(
    engine.includes('--desktop-backdrop": `url("/templates/${variant}/scroll-backdrop.webp")`') ||
      engine.includes('"--desktop-backdrop": `url("/templates/${variant}/scroll-backdrop.webp")`'),
    "InvitationEngine harus mengikat --desktop-backdrop ke scroll-backdrop.webp varian"
  );

  const pilots = read("components/templates/pilots.module.css");
  assert.match(
    pilots,
    /@media \(min-width: 431px\)\s*\{[\s\S]*?\.desktopBackdrop\s*\{[^}]*position:\s*fixed;[^}]*z-index:\s*-1;[^}]*background-image:\s*var\(--desktop-backdrop\);/,
    "desktopBackdrop harus fixed fullscreen hanya di desktop >= 431px"
  );
  assert.match(
    pilots,
    /\.root\[data-preview="true"\]:not\(\[data-demo="true"\]\)\s+\.desktopBackdrop,\s*:global\(\.admin-preview-screen\)\s+\.desktopBackdrop\s*\{\s*display:\s*none;\s*\}/,
    "desktopBackdrop harus nonaktif pada kartu katalog dan pratinjau admin"
  );

  assert.equal(BODY_CSS.length, 20);
  for (const name of BODY_CSS) {
    const css = read(`components/templates/${name}.module.css`);
    const bodyBlock = css.match(/\.body\s*\{([^}]*)\}/);
    assert.ok(bodyBlock, `${name}.module.css harus memiliki .body`);
    assert.doesNotMatch(
      bodyBlock[1],
      /box-shadow/,
      `${name}.module.css .body tidak boleh memiliki box-shadow`
    );
  }
});
