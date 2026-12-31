import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const page = read("app/admin/leads/page.tsx");
const css = read("app/admin/admin.css");
const validation = read("lib/lead-validation.ts");
const sql = read("supabase/lead_status_hasil.sql");

test("funnel lead sederhana: baru, dihubungi, lalu hasil vendor/referal/won/lost", () => {
  for (const label of ['label: "Baru"', 'label: "Dihubungi"', 'label: "Jadi vendor"', 'label: "Referal"', 'label: "Won"', 'label: "Lost"']) {
    assert.ok(page.includes(label), label);
  }
  assert.ok(validation.includes('"baru", "dihubungi", "vendor", "referal", "won", "lost"'));
  assert.ok(sql.includes("'vendor', 'referal', 'won', 'lost'"));
  // Bukan jadi akun, tanpa panel/badge/detail.
  assert.ok(!page.includes("Undang Jadi Akun"));
  assert.ok(!page.includes("Langkah berikutnya"));
  assert.ok(!page.includes("admin-lead-details"));
  assert.ok(!page.includes("admin-lead-badge"));
});

test("funnel lead sederhana: satu aksi utama per tahap, hasil dipilih setelah dihubungi", () => {
  assert.equal(page.match(/admin-btn-primary/g)?.length, 5); // card + modal WA + modal email + tombol Tambah Lead + submit modal tambah
  assert.ok(page.includes('stage === "baru"'));
  assert.ok(page.includes("Chat WhatsApp"));
  assert.ok(page.includes('stage === "dihubungi"'));
  assert.ok(page.includes("admin-lead-outcomes"));
  assert.ok(page.includes("outcomesFor(lead).map"));
  // Card hanya quick action; aksi sekunder pindah ke modal detail.
  assert.ok(page.includes("admin-lead-quick"));
  assert.ok(!page.includes("admin-lead-links"));
});

test("funnel lead sederhana: data card berlabel dan mobile tombol penuh", () => {
  assert.ok(page.includes("admin-lead-facts"));
  assert.ok(page.includes("formatEventDate"));
  assert.ok(page.includes("Belum dihubungi &gt; 1 hari"));
  assert.ok(css.includes(".admin-lead-action .admin-btn { width:100%;"));
  assert.ok(css.includes("min-height:44px"));
});

test("board lead side to side: satu kolom per kategori funnel, geser di mobile", () => {
  assert.ok(page.includes('className="admin-lead-board"'));
  assert.ok(page.includes("columns.map((column)"));
  assert.ok(page.includes("admin-lead-column stage-"));
  assert.ok(page.includes("admin-lead-column-head"));
  assert.ok(page.includes("admin-lead-column-empty"));
  // Chip filter tahap lama diganti kolom board.
  assert.ok(!page.includes("admin-lead-stages"));
  assert.ok(!page.includes("stageFilter"));
  assert.ok(css.includes("grid-auto-flow:column"));
  assert.ok(css.includes("overflow-x:auto"));
  assert.ok(css.includes("scroll-snap-type:x mandatory"));
  assert.ok(css.includes("grid-auto-columns:82vw"));
});

test("card lead persis versi board: kolom terang, judul tahap berwarna, sans", () => {
  const board = css.slice(css.indexOf("board funnel lead side to side"));
  for (const token of ["#f8f7f4", "#92400e", "#166534", "border-radius:16px", "stage-dihubungi", "stage-vendor"]) {
    assert.ok(board.includes(token), token);
  }
  // Gaya brand sesudahnya tidak dipakai lagi di board.
  for (const lama of ["#f7f5f2", "var(--font-fraunces)", "border-radius:20px"]) assert.ok(!board.includes(lama), lama);
});

test("card lead hanya data teratas + quick action, detail lengkap di modal", () => {
  assert.ok(page.includes("function topRows"));
  assert.ok(page.includes("admin-lead-detail-btn"));
  assert.ok(page.includes('aria-haspopup="dialog"'));
  assert.ok(page.includes('role="dialog"'));
  assert.ok(page.includes('aria-modal="true"'));
  assert.ok(page.includes("admin-lead-modal-details"));
  assert.ok(page.includes("detailRows(selected)"));
  assert.ok(page.includes('e.key === "Escape"'));
  // Nomor WhatsApp, sumber, pindah tahap, hapus tidak lagi di card.
  const card = page.slice(page.indexOf("const facts = topRows"), page.indexOf("{selected &&"));
  for (const lama of ["+${lead.whatsapp}", "lead.source", "Pindah tahap", "Hapus", "Follow-up"]) {
    assert.ok(!card.includes(lama), lama);
  }
  for (const token of [".admin-lead-modal", ".admin-lead-modal-details", ".admin-lead-quick"]) {
    assert.ok(css.includes(token), token);
  }
});

test("card lead tidak overflow kolom: track minmax(0,1fr), tombol boleh wrap", () => {
  const board = css.slice(css.indexOf("board funnel lead side to side"));
  for (const token of [
    ".admin-lead-column-body { display:grid; grid-template-columns:minmax(0,1fr);",
    ".admin-lead-card { padding:.875rem; display:grid; grid-template-columns:minmax(0,1fr);",
    "min-width:0; box-sizing:border-box; }",
    ".admin-lead-quick { display:grid; grid-template-columns:minmax(0,1fr);",
  ]) assert.ok(board.includes(token), token);
  // Tombol quick action/outcome tidak nowrap: label panjang tidak mendorong card keluar kolom.
  assert.ok(!board.includes("white-space:nowrap"), "nowrap di board lead");
});

test("modal lead mobile 2 kolom untuk detail dan aksi", () => {
  const mobile = css.slice(css.indexOf("@media (max-width:767px)", css.indexOf("board funnel lead")));
  assert.ok(mobile.includes(".admin-lead-modal-details { grid-template-columns:minmax(0,1fr) minmax(0,1fr);"));
  assert.ok(mobile.includes(".admin-lead-modal-actions { grid-template-columns:minmax(0,1fr) minmax(0,1fr);"));
  assert.ok(!mobile.includes(".admin-lead-modal-details, .admin-lead-modal-actions { grid-template-columns:1fr; }"));
});

test("data card lead berlabel ringkas agar maksudnya jelas", () => {
  for (const label of ['"Jenis"', '"Masuk"', '"Tanggal acara"', '"Tema undangan"', '"Template"', '"Usaha"', '"Kota"', '"Klien/bulan"']) {
    assert.ok(page.includes(label), label);
  }
  assert.ok(page.includes('<dl className="admin-lead-facts">'));
  assert.ok(css.includes(".admin-lead-facts dt"));
  assert.ok(css.includes("text-transform:uppercase"));
});

test("jenis lead ditentukan form asal dan semua sumber terpetakan", () => {
  const chrome = readFileSync("app/LandingChrome.tsx", "utf8");
  // Form pesanan = order, form kemitraan = partner, newsletter = newsletter.
  assert.match(chrome, /kind: "order",\s+source,/);
  assert.match(chrome, /kind: "order",\s+source: "landing-cta"/);
  assert.match(chrome, /kind: "partner",\s+source: "vendor"/);
  assert.match(chrome, /kind: "newsletter",\s+source: "footer"/);
  const about = readFileSync("app/about-us/page.tsx", "utf8");
  const contact = readFileSync("app/contact-us/page.tsx", "utf8");
  assert.match(about, /source="about-us"/);
  assert.match(contact, /source="contact-us"/);
  // Admin mengenal ketiga jenis, termasuk newsletter (bukan pesanan).
  const page = readFileSync("app/admin/leads/page.tsx", "utf8");
  assert.match(page, /newsletter: "Newsletter"/);
  assert.match(page, /<option value="newsletter">Newsletter<\/option>/);
  for (const source of ["landing-cta", "about-us", "contact-us", "vendor", "footer"]) {
    assert.ok(page.includes(`"${source}"`) || page.includes(`${source}:`), `label sumber ${source}`);
  }
});

test("audit total lead: sumber, hasil per jenis, inquiry, SQL selaras", () => {
  assert.ok(validation.includes("LEAD_SOURCES"));
  assert.ok(validation.includes('order: ["won", "lost"]'));
  assert.ok(validation.includes('partner: ["vendor", "referal", "lost"]'));
  assert.ok(validation.includes('newsletter: ["lost"]'));
  const inquiry = read("app/api/admin/website-inquiry/route.ts");
  assert.ok(inquiry.includes("newsletterLeads"));
  assert.ok(!inquiry.includes('else orderLeads += 1'));
  const invite = read("lib/server-invite.ts");
  assert.ok(!invite.includes('status: "selesai"'));
  assert.ok(invite.includes('lead.kind === "newsletter"'));
  const auditSql = read("supabase/lead_audit_total.sql");
  assert.ok(auditSql.includes("lead_submissions_newsletter_email_key"));
  assert.ok(read("supabase/lead_submissions.sql").includes("'order', 'partner', 'newsletter'"));
});

test("button hasil setelah dihubungi hanya sesuai jenis lead", () => {
  // Card dan modal memakai outcomesFor/statusesFor yang disaring LEAD_OUTCOMES.
  assert.ok(page.includes("outcomesFor(lead).map"));
  assert.ok(page.includes("statusesFor(selected).map"));
  assert.ok(page.includes("(LEAD_OUTCOMES[lead.kind] ?? [])"));
  // Status hasil yang tidak cocok jenis (mis. kemitraan lama selesai->Won)
  // kembali ke Dihubungi agar tombol hasil yang benar muncul.
  assert.ok(page.includes('!statusesFor(lead).includes(mapped)'));
  assert.ok(page.includes('return "dihubungi";'));
});

test("tambah lead WhatsApp manual di admin masuk kolom Dihubungi", () => {
  assert.ok(page.includes("Tambah Lead"));
  assert.ok(page.includes("Tambah Lead WhatsApp"));
  assert.ok(page.includes("Tambah ke Dihubungi"));
  // Modal sederhana: tanpa sumber halaman, tanpa pilihan tema.
  assert.ok(!page.includes("MANUAL_LEAD_ORIGINS"));
  assert.ok(!page.includes("Sumber halaman"));
  assert.ok(!page.includes("Pilihan Tema Undangan"));
  assert.ok(page.includes('whatsapp: "WhatsApp langsung"'));
  assert.ok(page.includes("Buka card"));
  const route = read("app/api/admin/leads/route.ts");
  assert.ok(route.includes("export async function POST"));
  assert.ok(route.includes("requireSuperAdmin"));
  assert.ok(route.includes("validateManualLeadInput"));
  assert.ok(route.includes('status: "dihubungi"'));
  assert.ok(route.includes('.in("status", ["baru", "dihubungi"])'));
  assert.ok(route.includes("status: 409"));
  // Sumber whatsapp tidak dibuka untuk form publik.
  assert.ok(!validation.includes('order: ["landing", "landing-cta", "about-us", "contact-us", "whatsapp"]'));
  assert.ok(css.includes(".admin-lead-add-form"));
  // Nomor WhatsApp dan tanggal acara bersampingan satu baris (grid 2 kolom):
  // keduanya tanpa is-wide untuk pesanan; nomor lebar penuh hanya kemitraan.
  assert.ok(page.includes('addForm.kind === "order" ? "admin-lead-add-field" : "admin-lead-add-field is-wide"'));
  assert.ok(!page.includes('admin-lead-add-field is-wide">\n                    <span>Tanggal acara'));
  assert.ok(css.includes(".admin-lead-add-form { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr);"));
});

test("pesan WhatsApp publik tanpa label sumber/UTM otomatis", () => {
  const inquiry = read("lib/website-inquiry.ts");
  assert.ok(!inquiry.includes("halaman ${"));
  assert.ok(!inquiry.includes("utm:${"));
  const tracked = read("app/TrackedAction.tsx");
  assert.ok(!tracked.includes("appendUtmToWaText"));
  assert.ok(!tracked.includes("[utm:"));
  for (const path of [
    "app/FloatingWhatsapp.tsx", "app/useWhatsapp.ts", "app/LandingChrome.tsx",
    "app/harga/page.tsx", "app/[slug]/page.tsx", "app/kontak/page.tsx",
    "app/contact-us/page.tsx", "app/vendor/page.tsx", "app/blog/[slug]/page.tsx",
  ]) {
    const src = read(path);
    assert.ok(!src.includes("appendUtmToWaText"), path);
    assert.ok(!src.includes("dari halaman /"), path);
    assert.ok(!src.includes("[utm:"), path);
  }
  // Analitik internal tetap mencatat klik + UTM, hanya teks chat yang bersih.
  assert.ok(tracked.includes("trackWebsiteInquiry"));
  assert.ok(tracked.includes("captureUtmSource()"));
});

test("font modal lead sama dengan card admin (Plus Jakarta Sans)", () => {
  // Modal menegaskan font admin sendiri, tidak mewarisi serif global.
  assert.ok(css.includes(".admin-lead-modal { font-family:var(--font-plus-jakarta-sans)"));
  // Kontrol form mewarisi font admin, bukan font bawaan browser.
  assert.match(css, /\.admin-btn \{[^}]*font-family: inherit;/);
  assert.match(css, /\.admin-input \{[^}]*font-family: inherit;[^}]*font-weight: 400;/);
  // Judul modal seberat judul card, label seberat label admin.
  assert.ok(css.includes(".admin-lead-modal-head h2 { margin:0; font-size:1.375rem; font-weight:700;"));
  assert.ok(css.includes(".admin-lead-add-field { display:grid; gap:.375rem; min-width:0; font-size:.8125rem; font-weight:600;"));
  // Textarea catatan tidak mewarisi tebal label lewat font:inherit.
  assert.ok(!css.includes(".admin-lead-add-note { resize:vertical; padding:.625rem .75rem; font:inherit; }"));
  assert.ok(css.includes(".admin-lead-add-note { resize:vertical; padding:.625rem .75rem; font-family:inherit; font-size:.84rem; font-weight:400;"));
});

test("polish kecil: tahun footer dinamis dan label Jenis modal pendek", () => {
  for (const path of ["components/TemplateV4.tsx", "app/fizah-hanif/page.tsx"]) {
    const src = read(path);
    assert.ok(src.includes("© {new Date().getFullYear()} Ulemika, All rights reserved."), path);
    assert.ok(!src.includes("© 2026 Ulemika"), path);
  }
  // Hanya select modal Tambah Lead yang dipendekkan agar terbaca di mobile;
  // nilai tersimpan dan label lengkap di filter/card/modal detail tetap sama.
  assert.ok(page.includes('<option value="order">Pesanan</option>'));
  assert.ok(page.includes('<option value="partner">Kemitraan</option>'));
  assert.ok(page.includes('order: "Pesanan undangan"'));
  assert.ok(page.includes('partner: "Kemitraan vendor"'));
});
