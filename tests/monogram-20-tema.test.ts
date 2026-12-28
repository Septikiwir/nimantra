import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { MONOGRAM_THEME } from "../lib/monogram.ts";
const themes=["sogan-keraton","priangan-teduh","songket-minang","kamboja-bali","ulos-danau","pucuk-melayu","mihrab-zamrud","hong-emas","surat-sepia","kapel-putih","angin-samudra","ilustrasi-berdua","taman-sage","noir-sinematik","beludru-burgundy","pastel-seoul","taman-kaca","terakota-rustic","editorial-gading","monogram-sakinah"];
test("22 tema punya font warna ornamen monogram",()=>{assert.equal(Object.keys(MONOGRAM_THEME).length,22);for(const id of ["v1","v4",...themes]){assert.ok(MONOGRAM_THEME[id].fontFamily);assert.match(MONOGRAM_THEME[id].accent,/^#/);}});
test("engine meneruskan logo mode, inisial tanpa &",()=>{const s=readFileSync("components/templates/InvitationEngine.tsx","utf8");assert.match(s,/logo=\{data\.media\.logo\}/);assert.match(s,/logoMode=\{data\.media\.logoMode\}/);assert.doesNotMatch(s,/first\(bride\)\} &/);});
test("preview form sesuai tema terpilih",()=>{const s=readFileSync("app/admin/LogoModePanel.tsx","utf8");assert.match(s,/monogramTheme\(template\)/);assert.match(s,/theme=\{template\}/);});
