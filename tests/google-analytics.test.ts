import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  googleAnalyticsIdError,
  isGaPublicPath,
  normalizeGoogleAnalyticsId,
} from "../lib/google-analytics.ts";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
} from "../lib/landing-content.ts";
import { detectSensitiveChanges } from "../lib/landing-versions.ts";

const read = (path: string) => readFileSync(path, "utf8");

test("GA ID kosong default dan format G- tervalidasi", () => {
  assert.equal(DEFAULT_LANDING_CONTENT.contact.googleAnalyticsId, "");
  assert.equal(normalizeGoogleAnalyticsId(" g-abc123xyz "), "G-ABC123XYZ");
  assert.equal(normalizeGoogleAnalyticsId("UA-123456-1"), "");
  assert.equal(normalizeGoogleAnalyticsId("G-"), "");
  assert.equal(normalizeGoogleAnalyticsId("<script>"), "");
  assert.equal(normalizeGoogleAnalyticsId(123), "");
  assert.equal(googleAnalyticsIdError({ contact: { googleAnalyticsId: "" } }), null);
  assert.equal(
    googleAnalyticsIdError({ contact: { googleAnalyticsId: "G-ABC123XYZ" } }),
    null
  );
  assert.match(
    googleAnalyticsIdError({ contact: { googleAnalyticsId: "bukan-id" } }) ?? "",
    /tidak valid/
  );
  // Dokumen CMS lama tanpa field tetap aman; ID rusak dibuang saat baca.
  const lama = normalizeLandingContent({ contact: { whatsapp: "62812" } });
  assert.equal(lama.contact.googleAnalyticsId, "");
  const rusak = normalizeLandingContent({
    contact: { googleAnalyticsId: "javascript:alert(1)" },
  });
  assert.equal(rusak.contact.googleAnalyticsId, "");
  const valid = normalizeLandingContent({
    contact: { googleAnalyticsId: "g-abc123xyz" },
  });
  assert.equal(valid.contact.googleAnalyticsId, "G-ABC123XYZ");
});

test("GA hanya halaman marketing, bukan undangan live/admin/portal", () => {
  for (const path of [
    "/",
    "/katalog",
    "/harga",
    "/contoh",
    "/vendor",
    "/blog",
    "/blog/panduan-undangan",
    "/about-us",
    "/contact-us",
    "/undangan-digital-adat-jawa",
    "/demo/v4",
    "/demo/sogan-keraton",
  ]) {
    assert.equal(isGaPublicPath(path), true, path);
  }
  for (const path of [
    "/raymond-lusi/v4",
    "/fizah-hanif",
    "/tamu",
    "/admin",
    "/admin/landing",
    "/dashboard",
    "/login",
    "/onboarding",
    "/auth/callback",
    "/api/analytics-config",
  ]) {
    assert.equal(isGaPublicPath(path), false, path);
  }
});

test("field GA di Kontak & Sosmed dan website_admin bisa menyimpan", () => {
  const cms = read("app/admin/landing/page.tsx");
  assert.match(cms, /label="Google Analytics ID"/);
  assert.match(cms, /googleAnalyticsId: v/);
  // Simpan terbit + draf memakai gerbang yang sama: super_admin dan
  // website_admin lolos, operator/member/impersonasi ditolak server.
  for (const route of [
    "app/api/admin/landing/route.ts",
    "app/api/admin/landing/draft/route.ts",
  ]) {
    const source = read(route);
    assert.match(source, /requireWebsiteOrSuperAdmin/, route);
    assert.match(source, /googleAnalyticsIdError\(body\)/, route);
  }
  const auth = read("lib/server-auth.ts");
  assert.match(auth, /isSuperAdmin\(auth\.account\) && !isWebsiteAdmin/);
  // Perubahan ID memicu konfirmasi sensitif sebelum terbit.
  const after = normalizeLandingContent({
    contact: { googleAnalyticsId: "G-ABC123XYZ" },
  });
  const changes = detectSensitiveChanges(DEFAULT_LANDING_CONTENT, after);
  assert.ok(changes.some((c) => c.label === "Google Analytics ID"));
});

test("tag hanya bila ID terisi, pageview SPA, event WhatsApp berlabel", () => {
  const ga = read("app/GoogleAnalytics.tsx");
  assert.match(ga, /googletagmanager\.com\/gtag\/js\?id=/);
  assert.match(ga, /send_page_view: false/);
  assert.match(ga, /"page_view"/);
  assert.match(ga, /isGaPublicPath\(pathname\)/);
  assert.match(ga, /allow_google_signals: false/);
  const layout = read("app/layout.tsx");
  assert.match(layout, /<GoogleAnalytics \/>/);
  assert.match(layout, /!isDraftPreview && <GoogleAnalytics \/>/);
  const inquiry = read("lib/website-inquiry.ts");
  assert.match(inquiry, /"whatsapp_click"/);
  assert.match(inquiry, /button_label: payload\.targetKey/);
  assert.match(inquiry, /source_path: payload\.sourcePath/);
  // Tombol WA yang dulu tidak ter-track kini berlabel sumber.
  assert.match(read("app/vendor/page.tsx"), /targetKey="vendor-hero"/);
  assert.match(read("app/blog/[slug]/page.tsx"), /targetKey=\{`blog:\$\{slug\}`\}/);
  assert.match(read("app/contact-us/page.tsx"), /trackKey: "contact-channel"/);
  const config = read("next.config.ts");
  assert.match(config, /googletagmanager\.com/);
  assert.match(config, /google-analytics\.com/);
});
