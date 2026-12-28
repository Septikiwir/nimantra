import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

// Toast brand Ulemika (2026-12-28): notifikasi success/error/warning
// di pojok kanan atas dengan brand identity homepage, dialog
// konfirmasi/input bermerek, dan tidak ada alert()/confirm()/prompt()
// bawaan browser tersisa di permukaan mana pun.

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

function listSourceFiles(dir: URL, prefix: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      out.push(
        ...listSourceFiles(new URL(`${entry.name}/`, dir), `${prefix}${entry.name}/`)
      );
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(`${prefix}${entry.name}`);
    }
  }
  return out;
}

test("tidak ada alert/confirm/prompt bawaan browser di app/components/lib", () => {
  const files = [
    ...listSourceFiles(new URL("../app/", import.meta.url), "app/"),
    ...listSourceFiles(new URL("../components/", import.meta.url), "components/"),
    ...listSourceFiles(new URL("../lib/", import.meta.url), "lib/"),
  ];
  const offenders: string[] = [];
  for (const file of files) {
    const source = read(file)
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    if (/\b(?:window\.)?(?:alert|confirm|prompt)\s*\(/.test(source)) {
      offenders.push(file);
    }
  }
  assert.deepEqual(offenders, []);
});

test("provider toast global terpasang di root layout", () => {
  const layout = read("app/layout.tsx");
  assert.match(layout, /<ToastProvider>\{children\}<\/ToastProvider>/);
});

test("tiga varian + dialog bermerek tersedia dari useToast", () => {
  const toast = read("app/Toast.tsx");
  assert.match(toast, /"success" \| "error" \| "warning"/);
  assert.match(toast, /confirmDialog/);
  assert.match(toast, /promptDialog/);
  assert.match(toast, /role="alertdialog"/);
  assert.match(toast, /aria-live/);
});

test("toast kanan atas dengan brand identity homepage", () => {
  const css = read("app/toast.module.css");
  assert.match(css, /\.toastStack \{[^}]*position: fixed;[^}]*right: 20px;/);
  assert.match(css, /#0156fc/);
  assert.match(css, /#021d55/);
  assert.match(css, /#d9e3f0/);
  assert.match(css, /Fraunces/);
  assert.match(css, /Plus Jakarta Sans/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /safe-area-inset-top/);
});

test("toast undangan ikut kanan atas dan brand yang sama", () => {
  const pilots = read("components/templates/pilots.module.css");
  assert.match(pilots, /\.toast \{[\s\S]*?right: 20px;[\s\S]*?#0156fc/);
  const globals = read("app/globals.css");
  assert.match(globals, /\.custom-toast \{[\s\S]*?right: 20px;[\s\S]*?#0156fc/);
});

test("notify form tidak lagi jatuh ke alert untuk admin", () => {
  const chrome = read("app/admin/MemberFormChrome.tsx").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(chrome, /\balert\s*\(/);
  assert.match(chrome, /showToast\(type, message\)/);
});
