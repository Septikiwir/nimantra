import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  cleanPortalSlug,
  deriveWeddingPinFromDate,
  mainOriginFromOrigin,
  normalizeIsoDateInput,
  portalUrlsForInvitation,
} from "../lib/guest-portal.ts";
import {
  portalCookieName,
  readCookieFromHeader,
  signPortalSessionToken,
  verifyPortalSessionToken,
  verifyWeddingPin,
} from "../lib/guest-portal-server.ts";
import { RESERVED_SLUGS } from "../lib/server-auth.ts";

test("deriveWeddingPinFromDate menghasilkan PIN 6 digit DDMMYY dari tanggal nikah", () => {
  assert.equal(deriveWeddingPinFromDate("2027-04-17"), "170427");
  assert.equal(deriveWeddingPinFromDate("2026-09-26T00:00:00Z"), "260926");
  assert.equal(deriveWeddingPinFromDate("2026-01-05"), "050126");
  assert.equal(deriveWeddingPinFromDate("2027-02-29"), null, "bukan tahun kabisat");
  assert.equal(deriveWeddingPinFromDate("2027-13-01"), null);
  assert.equal(deriveWeddingPinFromDate(""), null);
  assert.equal(deriveWeddingPinFromDate(null), null);
});

test("normalizeIsoDateInput menormalkan ISO lengkap dan teks tanggal Indonesia untuk input[type=date]", () => {
  assert.equal(normalizeIsoDateInput("2027-04-17"), "2027-04-17");
  assert.equal(normalizeIsoDateInput("2026-09-26T08:00:00+07:00"), "2026-09-26");
  assert.equal(normalizeIsoDateInput("", "17 April 2027"), "2027-04-17");
  assert.equal(
    normalizeIsoDateInput(null, "Sabtu, 26 September 2026"),
    "2026-09-26"
  );
  assert.equal(normalizeIsoDateInput("", "Tanggal"), "");
});

test("URL subdomain tamu & domain utama beradaptasi ke domain baru tanpa edit kode", () => {
  assert.equal(
    mainOriginFromOrigin("https://tamu.nimantra.vercel.app"),
    "https://nimantra.vercel.app"
  );
  assert.equal(
    mainOriginFromOrigin("https://tamu.domainbaru.com"),
    "https://domainbaru.com"
  );
  assert.equal(
    mainOriginFromOrigin("https://domainbaru.com"),
    "https://domainbaru.com"
  );

  const vercelUrls = portalUrlsForInvitation(
    "https://nimantra.vercel.app",
    "raymond-lusi"
  );
  assert.equal(
    vercelUrls.subdomainUrl,
    "https://tamu.nimantra.vercel.app/?id=raymond-lusi"
  );
  assert.equal(
    vercelUrls.directUrl,
    "https://nimantra.vercel.app/tamu?id=raymond-lusi"
  );

  const customUrls = portalUrlsForInvitation(
    "https://tamu.ulemika.id",
    "raymond-lusi"
  );
  assert.equal(
    customUrls.subdomainUrl,
    "https://tamu.ulemika.id/?id=raymond-lusi"
  );
  assert.equal(customUrls.directUrl, "https://ulemika.id/tamu?id=raymond-lusi");
});

test("token sesi HttpOnly memverifikasi PIN tanggal nikah, mengisolasi slug, dan gugur saat tanggal diubah", () => {
  const secret = "unit-test-secret-key-at-least-32-characters-long";
  const now = 1_800_000_000_000;
  const pin = deriveWeddingPinFromDate("2027-04-17");
  assert.equal(pin, "170427");

  assert.equal(verifyWeddingPin("170427", pin), true);
  assert.equal(verifyWeddingPin("170426", pin), false);
  assert.equal(verifyWeddingPin("17042", pin), false);
  assert.equal(verifyWeddingPin("abcdef", pin), false);

  const token = signPortalSessionToken("raymond-lusi", pin!, secret, now);
  assert.equal(
    verifyPortalSessionToken(token, "raymond-lusi", pin, secret, now + 60_000),
    true
  );
  // Slug lain tidak boleh memakai token ini
  assert.equal(
    verifyPortalSessionToken(token, "pasangan-lain", pin, secret, now + 60_000),
    false
  );
  // Bila tanggal nikah berubah di admin (PIN berubah), sesi lama otomatis ditolak
  assert.equal(
    verifyPortalSessionToken(
      token,
      "raymond-lusi",
      deriveWeddingPinFromDate("2027-05-18"),
      secret,
      now + 60_000
    ),
    false
  );
  // Token kadaluarsa ditolak
  assert.equal(
    verifyPortalSessionToken(
      token,
      "raymond-lusi",
      pin,
      secret,
      now + 31 * 24 * 60 * 60 * 1000
    ),
    false
  );

  const cookieName = portalCookieName("raymond-lusi", secret);
  assert.notEqual(cookieName, portalCookieName("pasangan-lain", secret));
  assert.equal(
    readCookieFromHeader(`foo=1; ${cookieName}=${encodeURIComponent(token)}; bar=2`, cookieName),
    token
  );
});

test("slug 'tamu' dicadangkan, proxy tamu.* terkonfigurasi, dan form admin memastikan input[type=date]", () => {
  assert.equal(RESERVED_SLUGS.has("tamu"), true);
  assert.equal(cleanPortalSlug("Raymond-Lusi!!"), "raymond-lusi");

  const proxySrc = readFileSync("proxy.ts", "utf8");
  assert.ok(proxySrc.includes('host.startsWith("tamu.")'));
  assert.ok(proxySrc.includes('rewriteUrl.pathname = "/tamu"'));
  assert.ok(proxySrc.includes('pathname.startsWith("/api/tamu/")'));

  const newForm = readFileSync("app/admin/new/page.tsx", "utf8");
  const editForm = readFileSync("app/admin/edit/[slug]/page.tsx", "utf8");
  for (const src of [newForm, editForm]) {
    assert.ok(src.includes('type="date"'), "input Tanggal Acara wajib type=date");
    assert.ok(
      src.includes("deriveWeddingPinFromDate"),
      "form wajib memvalidasi PIN/tanggal & menampilkan pratinjau PIN"
    );
  }
  assert.ok(
    editForm.includes("normalizeIsoDateInput"),
    "edit form wajib menormalkan tanggal lama ke YYYY-MM-DD"
  );

  const authApi = readFileSync("app/api/tamu/auth/route.ts", "utf8");
  assert.ok(authApi.includes("httpOnly: true"));
  assert.ok(authApi.includes("enforcePortalPinRateLimit"));
  assert.ok(authApi.includes("brideName") && authApi.includes("groomName"));

  const sharePanel = readFileSync("app/admin/guests/[slug]/SharePanel.tsx", "utf8");
  assert.ok(sharePanel.includes("mainOriginFromOrigin"));
});

test("Portal Pengantin memakai styling homepage Ulemika, Hasil Generate, dan modal Template pesan", () => {
  const portalClient = readFileSync("app/tamu/GuestPortalClient.tsx", "utf8");
  const portalCss = readFileSync("app/tamu/tamu.module.css", "utf8");

  assert.ok(portalClient.includes("./tamu.module.css"));
  assert.ok(portalClient.includes("@/lib/display-fonts"));
  assert.ok(portalClient.includes("sharePresetOptions"));
  for (const token of ["[tamu]", "[mempelai_1]", "[mempelai_2]", "[link]"]) {
    assert.ok(portalClient.includes(token), `Portal client wajib memiliki chip variabel ${token}`);
  }
  assert.ok(portalClient.includes("Hasil Generate"));
  assert.ok(portalClient.includes("Kirim Undangan via WhatsApp"));
  assert.ok(portalClient.includes("Bagikan ke Media Sosial Lainnya"));
  assert.ok(portalClient.includes("Daftar Tamu Tersimpan"));
  assert.ok(portalClient.includes("Reset default"));
  assert.ok(portalClient.includes("Terapkan"));

  // Token warna dan font homepage Ulemika hadir di CSS modul portal
  assert.ok(portalCss.includes("#f7f5f2"));
  assert.ok(portalCss.includes("#0156fc"));
  assert.ok(portalCss.includes("--font-fraunces"));
  assert.ok(portalCss.includes("--font-plus-jakarta-sans"));
});
