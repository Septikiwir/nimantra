import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { MONOGRAM_THEME } from "../lib/monogram.ts";
const themes=["sogan-keraton","priangan-teduh","songket-minang","kamboja-bali","ulos-danau","pucuk-melayu","mihrab-zamrud","hong-emas","surat-sepia","kapel-putih","angin-samudra","ilustrasi-berdua","taman-sage","noir-sinematik","beludru-burgundy","pastel-seoul","taman-kaca","terakota-rustic","editorial-gading","monogram-sakinah","lengkung-krem","kelabu-bokeh","atelier-zaitun","galeri-monokrom","panggung-noir"];
test("27 tema punya font warna monogram tanpa ornamen titik",()=>{assert.equal(Object.keys(MONOGRAM_THEME).length,27);for(const id of ["v1","v4",...themes]){assert.ok(MONOGRAM_THEME[id].fontFamily);assert.match(MONOGRAM_THEME[id].color,/^#/);}const logo=readFileSync("components/CoupleLogo.tsx","utf8");assert.doesNotMatch(logo,/data-monogram-ornament|ornament/);});
test("engine meneruskan logo mode, inisial tanpa &",()=>{const s=readFileSync("components/templates/InvitationEngine.tsx","utf8");assert.match(s,/logo=\{data\.media\.logo\}/);assert.match(s,/logoMode=\{data\.media\.logoMode\}/);assert.doesNotMatch(s,/first\(bride\)\} &/);});
test("preview form sesuai tema terpilih",()=>{const s=readFileSync("app/admin/LogoModePanel.tsx","utf8");assert.match(s,/monogramTheme\(template\)/);assert.match(s,/theme=\{template\}/);});
const cssFile: Record<string,string> = {
  "sogan-keraton":"sogan","priangan-teduh":"priangan","songket-minang":"songket","kamboja-bali":"kamboja",
  "ulos-danau":"ulos","pucuk-melayu":"pucuk","mihrab-zamrud":"mihrab","hong-emas":"hong","surat-sepia":"surat",
  "kapel-putih":"kapel","angin-samudra":"angin","ilustrasi-berdua":"ilustrasi","taman-sage":"sage",
  "noir-sinematik":"noir","beludru-burgundy":"beludru","pastel-seoul":"pastel","taman-kaca":"tamanKaca",
  "terakota-rustic":"terakota","editorial-gading":"editorial","monogram-sakinah":"sakinah",
  "lengkung-krem":"sinematik","kelabu-bokeh":"sinematik","atelier-zaitun":"sinematik","galeri-monokrom":"sinematik","panggung-noir":"sinematik",
};
const firstFamily = (value: string) => value.split(",")[0].trim().replace(/^var\(--font-/, "").replace(/\)$/, "").replace(/^['"]|['"]$/g, "").toLowerCase();
test("font monogram sama persis font display tema dan benar-benar dimuat", () => {
  const loader = readFileSync("lib/template-fonts.ts", "utf8");
  const globals = readFileSync("app/template.css", "utf8");
  for (const id of themes) {
    const css = readFileSync(`components/templates/${cssFile[id]}.module.css`, "utf8");
    const variantClass: Record<string,string> = { "lengkung-krem":"lengkung", "kelabu-bokeh":"bokeh", "atelier-zaitun":"atelier", "galeri-monokrom":"galeri", "panggung-noir":"noir" };
    const scoped = variantClass[id] ? (css.match(new RegExp(`\\.${variantClass[id]} \\{([\\s\\S]*?)\\n\\}`))?.[1] || "") : css;
    const display = scoped.match(/--font-display:\s*([^;]+);/)?.[1] || "";
    assert.equal(firstFamily(MONOGRAM_THEME[id].fontFamily), firstFamily(display), `${id}: font monogram harus font display tema`);
    const family = firstFamily(display);
    if (family === "dream-avenue" || family === "collina-regular") {
      assert.match(globals, new RegExp(`font-family:\\s*'${family === "dream-avenue" ? "Dream-Avenue" : "Collina-Regular"}'`), `${id}: @font-face lokal`);
    } else {
      assert.ok(loader.includes(`@fontsource/${family}/`) || loader.includes(`@fontsource-variable/${family}`), `${id}: ${family} dimuat template-fonts`);
    }
  }
  for (const surface of ["app/[slug]/[template]/page.tsx", "app/CatalogPreview.tsx", "app/admin/InvitationPreview.tsx"]) {
    assert.match(readFileSync(surface, "utf8"), /lib\/template-fonts/, `${surface} memuat font template`);
  }
});
