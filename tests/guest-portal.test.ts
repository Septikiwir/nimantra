import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  cleanPortalSlug,
  mainOriginFromOrigin,
  normalizeIsoDateInput,
  portalUrlsForInvitation,
} from "../lib/guest-portal.ts";
import { RESERVED_SLUGS } from "../lib/server-auth.ts";

test("normalizeIsoDateInput menormalkan ISO lengkap dan teks tanggal Indonesia untuk input[type=date]", () => {
  assert.equal(normalizeIsoDateInput("2027-04-17"), "2027-04-17");
  assert.equal(normalizeIsoDateInput("2026-09-26T08:00:00+07:00"), "2026-09-26");
  assert.equal(normalizeIsoDateInput("", "17 April 2027"), "2027-04-17");
  assert.equal(
    normalizeIsoDateInput(null, "Sabtu, 26 September 2026"),
    "2026-09-26"
  );
  assert.equal(normalizeIsoDateInput("", "Tanggal"), "");
  assert.equal(normalizeIsoDateInput("2027-02-29"), "");
  assert.equal(normalizeIsoDateInput("2027-13-01"), "");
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

test("slug 'tamu' dicadangkan, proxy tamu.* aktif, dan portal terbuka langsung tanpa PIN", () => {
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
      src.includes("normalizeIsoDateInput"),
      "form wajib memvalidasi tanggal kalender YYYY-MM-DD"
    );
    assert.ok(
      !src.includes("PIN Portal Pengantin"),
      "form admin tidak lagi menampilkan teks PIN portal"
    );
  }

  const authApi = readFileSync("app/api/tamu/auth/route.ts", "utf8");
  assert.ok(authApi.includes("brideName") && authApi.includes("groomName"));
  assert.ok(!authApi.includes("verifyWeddingPin"));
  assert.ok(!authApi.includes("enforcePortalPinRateLimit"));

  const shareApi = readFileSync("app/api/tamu/share/route.ts", "utf8");
  assert.ok(shareApi.includes("loadPortalInvitationBySlug"));
  assert.ok(!shareApi.includes("verifyPortalSessionToken"));

  const portalCard = readFileSync("app/admin/PortalAccessCard.tsx", "utf8");
  assert.ok(portalCard.includes("Tanpa Login &amp; Tanpa PIN"));
  assert.ok(!portalCard.includes("deriveWeddingPinFromDate"));

  const sharePanel = readFileSync("app/admin/guests/[slug]/SharePanel.tsx", "utf8");
  assert.ok(sharePanel.includes("mainOriginFromOrigin"));
});

test("Portal Pengantin memakai styling homepage Ulemika, Hasil Generate, dan modal Template pesan tanpa gerbang PIN", () => {
  const portalClient = readFileSync("app/tamu/GuestPortalClient.tsx", "utf8");
  const portalCss = readFileSync("app/tamu/tamu.module.css", "utf8");

  assert.ok(portalClient.includes("./tamu.module.css"));
  assert.ok(portalClient.includes("@/lib/display-fonts"));
  assert.ok(portalClient.includes("sharePresetOptions"));
  assert.ok(!portalClient.includes("portal-pin-input"));
  assert.ok(!portalClient.includes("handleVerifyPin"));
  assert.ok(!portalClient.includes("Masukkan 6 Digit PIN"));

  for (const token of ["[tamu]", "[mempelai_1]", "[mempelai_2]", "[link]"]) {
    assert.ok(portalClient.includes(token), `Portal client wajib memiliki chip variabel ${token}`);
  }
  assert.ok(portalClient.includes("Hasil Generate"));
  assert.ok(portalClient.includes("Kirim Undangan via WhatsApp"));
  assert.ok(portalClient.includes("WHATSAPP_ICON_PATH"));
  assert.ok(portalClient.includes("M17.472 14.382"));
  assert.ok(portalClient.includes("Bagikan ke Media Sosial Lainnya"));
  assert.ok(portalClient.includes("navigator.share({"));
  assert.ok(
    !/navigator\.share\(\{[^}]*\burl\b/.test(portalClient),
    "navigator.share tidak boleh mengirim properti url terpisah agar pesan tidak dibuang aplikasi medsos"
  );
  assert.ok(!portalClient.includes("Daftar Tamu Tersimpan"));
  assert.ok(!portalClient.includes("Riwayat Tamu & Tambah Massal"));
  assert.ok(portalClient.includes("Reset default"));
  assert.ok(portalClient.includes("Terapkan"));

  // Token warna dan font homepage Ulemika + tombol Salin/Tes sejajar di mobile
  assert.ok(portalCss.includes("#f7f5f2"));
  assert.ok(portalCss.includes("#0156fc"));
  assert.ok(portalCss.includes("--font-fraunces"));
  assert.ok(portalCss.includes("--font-plus-jakarta-sans"));
  assert.ok(portalCss.includes("white-space: nowrap"));
});
