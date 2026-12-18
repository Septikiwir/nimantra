"use client";

import React, { useCallback, useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-client";
import {
  DEFAULT_LANDING_CONTENT,
  type LandingContent,
} from "@/lib/landing-content";
import { templateLabel } from "@/lib/templates";

type Notice = { type: "success" | "error"; text: string } | null;
type LoadResult = {
  data: LandingContent;
  saved: boolean;
  setupRequired?: boolean;
  updatedAt?: string | null;
};

type PageId = "landing" | "katalog" | "vendor" | "blog" | "about" | "contact" | "umum";

const PAGES: { id: PageId; label: string; path: string; description: string }[] = [
  { id: "landing", label: "Landing", path: "/", description: "Halaman utama: hero, fitur, harga, cara pesan, testimoni, FAQ, section vendor, dan CTA penutup." },
  { id: "katalog", label: "Katalog", path: "/katalog", description: "Nama jual, badge, karakter desain, dan tautan demo tiap template. Template yang sama juga tampil di section katalog landing." },
  { id: "vendor", label: "Vendor", path: "/vendor", description: "Halaman kemitraan /vendor: judul, komisi, sorotan, panduan bertahap, dan FAQ kemitraan." },
  { id: "blog", label: "Blog", path: "/blog", description: "Judul halaman blog dan artikel-artikelnya." },
  { id: "about", label: "About Us", path: "/about-us", description: "Cerita, nilai, dan bagian tambahan halaman /about-us." },
  { id: "contact", label: "Contact Us", path: "/contact-us", description: "Judul, checklist sebelum chat, dan catatan halaman /contact-us. Kanal kontaknya ada di tab Pengaturan Umum." },
  { id: "umum", label: "Pengaturan Umum", path: "/", description: "Kontak dan media sosial yang dipakai semua halaman: tombol WhatsApp, footer, dan halaman kontak." },
];

const grid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
  gap: "1rem",
};
const stack: React.CSSProperties = { display: "grid", gap: "1.25rem" };

function Field({
  label,
  value,
  onChange,
  placeholder,
  helper,
  textarea,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  helper?: string;
  textarea?: boolean;
}) {
  return (
    <label style={{ display: "grid", gap: "0.4rem" }}>
      <span className="admin-label">{label}</span>
      {textarea ? (
        <textarea
          className="admin-input"
          value={value}
          placeholder={placeholder}
          rows={3}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          className="admin-input"
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {helper && <span className="admin-helper">{helper}</span>}
    </label>
  );
}

function Section({
  title,
  description,
  children,
  action,
  show = true,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  show?: boolean;
}) {
  if (!show) return null;
  return (
    <section className="admin-card" style={{ padding: "1.5rem" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "1rem",
          flexWrap: "wrap",
          marginBottom: "1.25rem",
        }}
      >
        <div>
          <h2 className="admin-h2" style={{ margin: 0 }}>{title}</h2>
          <p className="admin-p" style={{ margin: "0.35rem 0 0" }}>{description}</p>
        </div>
        {action}
      </div>
      <div style={stack}>{children}</div>
    </section>
  );
}

function ItemBox({
  title,
  onRemove,
  children,
  collapsible,
  defaultOpen = true,
}: {
  title: string;
  onRemove?: () => void;
  children: React.ReactNode;
  collapsible?: boolean;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const expanded = !collapsible || open;
  return (
    <div
      style={{
        border: "1px solid var(--color-admin-border, #e2e8f0)",
        borderRadius: 14,
        padding: "1.1rem",
        display: "grid",
        gap: "1rem",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
        {collapsible ? (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setOpen((v) => !v)}
            style={{ background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left", font: "inherit" }}
          >
            <strong>{expanded ? "▾" : "▸"} {title}</strong>
          </button>
        ) : (
          <strong>{title}</strong>
        )}
        {onRemove && (
          <button type="button" className="admin-btn admin-btn-danger" onClick={onRemove}>
            Hapus
          </button>
        )}
      </div>
      {expanded && children}
    </div>
  );
}

export default function LandingCmsPage() {
  const [content, setContent] = useState<LandingContent>(DEFAULT_LANDING_CONTENT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [setupRequired, setSetupRequired] = useState(false);
  const [savedOnce, setSavedOnce] = useState(false);
  const [activePage, setActivePage] = useState<PageId>("landing");
  const [baseline, setBaseline] = useState<LandingContent>(DEFAULT_LANDING_CONTENT);
  const [templateQuery, setTemplateQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await adminFetch<LoadResult>("/api/admin/landing");
      setContent(result.data);
      setBaseline(result.data);
      setSavedOnce(result.saved);
      setSetupRequired(Boolean(result.setupRequired));
    } catch (error) {
      setNotice({
        type: "error",
        text: error instanceof Error ? error.message : "Gagal memuat konten landing.",
      });
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    setSaving(true);
    setNotice(null);
    try {
      const result = await adminFetch<LoadResult>("/api/admin/landing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(content),
      });
      setContent(result.data);
      setBaseline(result.data);
      setSavedOnce(true);
      setSetupRequired(false);
      setNotice({
        type: "success",
        text: "Konten landing tersimpan. Halaman utama memperbarui tampilannya dalam waktu sekitar satu menit.",
      });
    } catch (error) {
      setNotice({
        type: "error",
        text: error instanceof Error ? error.message : "Gagal menyimpan konten landing.",
      });
    }
    setSaving(false);
  }

  const patch = <K extends keyof LandingContent>(key: K, value: LandingContent[K]) =>
    setContent((prev) => ({ ...prev, [key]: value }));

  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const pageDirty = (page: PageId): boolean => {
    switch (page) {
      case "landing":
        return !(
          same(content.hero, baseline.hero) && same(content.features, baseline.features) &&
          same(content.packages, baseline.packages) && same(content.steps, baseline.steps) &&
          same(content.testimonials, baseline.testimonials) && same(content.faqs, baseline.faqs) &&
          same(content.cta, baseline.cta) &&
          content.partner.title === baseline.partner.title &&
          content.partner.subtitle === baseline.partner.subtitle
        );
      case "katalog":
        return !same(content.templates, baseline.templates);
      case "vendor":
        return !same(
          [content.partner.commission, content.partner.commissionRate, content.partner.highlightsTitle,
           content.partner.pageTitle, content.partner.pageSubtitle, content.partner.highlights,
           content.partner.sections, content.partner.faqs],
          [baseline.partner.commission, baseline.partner.commissionRate, baseline.partner.highlightsTitle,
           baseline.partner.pageTitle, baseline.partner.pageSubtitle, baseline.partner.highlights,
           baseline.partner.sections, baseline.partner.faqs]
        );
      case "blog":
        return !same(content.blog, baseline.blog);
      case "about":
        return !same(content.about, baseline.about);
      case "contact":
        return !same(content.contactPage, baseline.contactPage);
      case "umum":
        return !same(content.contact, baseline.contact);
    }
  };
  const dirty = PAGES.some((page) => pageDirty(page.id));
  const active = PAGES.find((page) => page.id === activePage) ?? PAGES[0];

  if (loading) {
    return (
      <div className="animate-fade-in">
        <header className="admin-page-head">
          <div>
            <h1 className="admin-h1">Konten Website</h1>
            <p className="admin-p">Memuat konten…</p>
          </div>
        </header>
      </div>
    );
  }

  return (
    <div className="animate-fade-in" style={{ paddingBottom: "6rem" }}>
      <header className="admin-page-head">
        <div>
          <h1 className="admin-h1">Konten Website</h1>
          <p className="admin-p">
            Pilih halaman di bawah, isi field halaman itu saja, lalu simpan sekali untuk semua
            halaman. Perubahan tampil tanpa perlu deploy ulang; berpindah tab tidak menghapus editan
            yang belum disimpan.
          </p>
        </div>
        <a href={active.path} target="_blank" rel="noopener noreferrer" className="admin-btn admin-btn-ghost">
          Lihat Halaman {active.label}
        </a>
      </header>

      <div className="admin-alert" role="note" style={{ background: "#fef9c3", borderColor: "#fde68a", color: "#713f12" }}>
        <span>
          Data awal di bawah ini adalah <strong>dummy/contoh</strong> (harga Rp 000.000, testimoni
          contoh, nama template contoh). Ganti dengan data asli sebelum landing dipromosikan.
          {!savedOnce && " Konten belum pernah disimpan, jadi landing masih memakai data dummy bawaan."}
        </span>
      </div>

      {setupRequired && (
        <div className="admin-alert error" role="alert">
          <span>
            Tabel <code>landing_content</code> belum dibuat di Supabase. Jalankan SQL pada berkas{" "}
            <code>supabase/landing_content.sql</code> di Supabase SQL Editor, lalu simpan lagi.
            Landing tetap tampil memakai data dummy selama tabel belum ada.
          </span>
        </div>
      )}

      {notice && (
        <div className={`admin-alert ${notice.type}`} role="status" aria-live="polite">
          <span>{notice.text}</span>
          <button type="button" className="admin-btn admin-btn-ghost" onClick={() => setNotice(null)}>
            Tutup
          </button>
        </div>
      )}

      <nav aria-label="Pilih halaman yang diedit" className="admin-card" style={{ padding: "0.75rem", marginBottom: "1.25rem" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
          {PAGES.map((page) => {
            const selected = page.id === activePage;
            return (
              <button
                key={page.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setActivePage(page.id)}
                className={`admin-btn ${selected ? "admin-btn-primary" : "admin-btn-ghost"}`}
                style={{ display: "grid", gap: "0.1rem", textAlign: "left", padding: "0.55rem 0.9rem" }}
              >
                <span>
                  {page.label}
                  {pageDirty(page.id) && <span aria-label="ada perubahan belum disimpan" title="Ada perubahan belum disimpan"> •</span>}
                </span>
                <span style={{ fontSize: "0.72rem", opacity: 0.75 }}>{page.path}</span>
              </button>
            );
          })}
        </div>
        <p className="admin-p" style={{ margin: "0.75rem 0 0" }}>
          <strong>{active.label}</strong> — {active.description}
        </p>
      </nav>

      <div style={stack}>
        <Section show={activePage === "landing"} title="Hero" description="Bagian paling atas landing dan mockup ponselnya.">
          <div style={grid}>
            <Field label="Badge" helper="Label kecil di atas judul, contoh: 24 template pilihan." value={content.hero.badge} onChange={(v) => patch("hero", { ...content.hero, badge: v })} />
            <Field label="Judul" value={content.hero.title} onChange={(v) => patch("hero", { ...content.hero, title: v })} />
            <Field label="Judul aksen (bagian judul yang berganti gaya font)" helper="Frasa penutup judul yang dianimasikan di hero." value={content.hero.titleAccent} onChange={(v) => patch("hero", { ...content.hero, titleAccent: v })} />
            <Field label="Nama di mockup ponsel" value={content.hero.coupleNames} onChange={(v) => patch("hero", { ...content.hero, coupleNames: v })} placeholder="Contoh: Alya & Bima" />
            <Field label="Baris acara di mockup" value={content.hero.eventLine} onChange={(v) => patch("hero", { ...content.hero, eventLine: v })} placeholder="Contoh: Sabtu, 12 Desember 2026" />
          </div>
          <Field label="Subjudul" textarea value={content.hero.subtitle} onChange={(v) => patch("hero", { ...content.hero, subtitle: v })} />
        </Section>

        <Section show={activePage === "katalog"} title="Katalog Template" description="Nama jual dan tautan demo untuk template di registry (V1–V4 dan template baru). ID template tidak bisa diubah dari CMS.">
          <Field
            label="Cari template"
            value={templateQuery}
            onChange={setTemplateQuery}
            placeholder="Ketik nama template, contoh: Taman"
            helper={`${content.templates.length} template. Klik nama template untuk membuka field-nya; yang lain tetap tertutup agar ringkas.`}
          />
          {content.templates
            .map((tpl, i) => ({ tpl, i }))
            .filter(({ tpl }) =>
              `${tpl.name} ${templateLabel(tpl.version)}`.toLowerCase().includes(templateQuery.trim().toLowerCase())
            )
            .map(({ tpl, i }) => (
            <ItemBox key={tpl.version} title={tpl.name || templateLabel(tpl.version)} collapsible defaultOpen={false}>
              <div style={grid}>
                <Field
                  label="Nama template"
                  value={tpl.name}
                  onChange={(v) => patch("templates", content.templates.map((t, j) => (j === i ? { ...t, name: v } : t)))}
                />
                <Field
                  label="Badge (boleh kosong)"
                  value={tpl.badge}
                  onChange={(v) => patch("templates", content.templates.map((t, j) => (j === i ? { ...t, badge: v } : t)))}
                  placeholder="Contoh: Baru"
                />
                <Field
                  label="Tautan demo"
                  value={tpl.demoUrl}
                  onChange={(v) => patch("templates", content.templates.map((t, j) => (j === i ? { ...t, demoUrl: v } : t)))}
                  placeholder="/slug-contoh/v1"
                  helper="Undangan contoh yang aman dibuka publik."
                />
              </div>
              <Field
                label="Karakter desain"
                textarea
                value={tpl.character}
                onChange={(v) => patch("templates", content.templates.map((t, j) => (j === i ? { ...t, character: v } : t)))}
              />
            </ItemBox>
            ))}
          {content.templates.every(
            (tpl) => !`${tpl.name} ${templateLabel(tpl.version)}`.toLowerCase().includes(templateQuery.trim().toLowerCase())
          ) && <p className="admin-p">Tidak ada template yang cocok dengan pencarian itu.</p>}
        </Section>

        <Section
          show={activePage === "landing"} title="Fitur"
          description="Kartu fitur bento. Kartu pertama tampil lebar berwarna hijau gelap."
          action={
            content.features.length < 9 ? (
              <button type="button" className="admin-btn admin-btn-ghost" onClick={() => patch("features", [...content.features, { title: "Fitur baru", description: "" }])}>
                + Tambah Fitur
              </button>
            ) : undefined
          }
        >
          {content.features.map((feature, i) => (
            <ItemBox
              key={i}
              title={`Fitur ${i + 1}`}
              onRemove={content.features.length > 1 ? () => patch("features", content.features.filter((_, j) => j !== i)) : undefined}
            >
              <Field label="Judul manfaat" value={feature.title} onChange={(v) => patch("features", content.features.map((f, j) => (j === i ? { ...f, title: v } : f)))} />
              <Field label="Penjelasan" textarea value={feature.description} onChange={(v) => patch("features", content.features.map((f, j) => (j === i ? { ...f, description: v } : f)))} />
            </ItemBox>
          ))}
        </Section>

        <Section
          show={activePage === "landing"} title="Harga / Paket"
          description="Harga dummy Rp 000.000 wajib diganti harga asli, termasuk masa aktif dan revisi."
          action={
            content.packages.length < 4 ? (
              <button
                type="button"
                className="admin-btn admin-btn-ghost"
                onClick={() =>
                  patch("packages", [
                    ...content.packages,
                    { name: "Paket baru", price: "Rp 000.000", priceValue: 0, period: "", description: "", features: [""], highlighted: false },
                  ])
                }
              >
                + Tambah Paket
              </button>
            ) : undefined
          }
        >
          {content.packages.map((pkg, i) => (
            <ItemBox
              key={i}
              title={pkg.name || `Paket ${i + 1}`}
              onRemove={content.packages.length > 1 ? () => patch("packages", content.packages.filter((_, j) => j !== i)) : undefined}
            >
              <div style={grid}>
                <Field label="Nama paket" value={pkg.name} onChange={(v) => patch("packages", content.packages.map((p, j) => (j === i ? { ...p, name: v } : p)))} />
                <Field label="Harga" value={pkg.price} onChange={(v) => patch("packages", content.packages.map((p, j) => (j === i ? { ...p, price: v } : p)))} placeholder="Rp 149.000" />
                <Field label="Harga numerik untuk simulator (rupiah)" value={String(pkg.priceValue)} onChange={(v) => patch("packages", content.packages.map((p, j) => (j === i ? { ...p, priceValue: Number(v.replace(/[^0-9]/g, "")) || 0 } : p)))} placeholder="149000" helper="Angka murni, dipakai simulator komisi vendor. Teks harga di atas hanya tampilan." />
                <Field label="Keterangan harga" value={pkg.period} onChange={(v) => patch("packages", content.packages.map((p, j) => (j === i ? { ...p, period: v } : p)))} placeholder="sekali bayar" />
              </div>
              <Field label="Deskripsi" textarea value={pkg.description} onChange={(v) => patch("packages", content.packages.map((p, j) => (j === i ? { ...p, description: v } : p)))} />
              <Field
                label="Isi paket (satu baris per poin)"
                textarea
                value={pkg.features.join("\n")}
                onChange={(v) => patch("packages", content.packages.map((p, j) => (j === i ? { ...p, features: v.split("\n") } : p)))}
                helper="Contoh baris: Masa aktif 1 tahun"
              />
              <label style={{ display: "flex", gap: "0.6rem", alignItems: "center" }}>
                <input
                  type="checkbox"
                  checked={pkg.highlighted}
                  onChange={(e) =>
                    patch(
                      "packages",
                      content.packages.map((p, j) => ({ ...p, highlighted: j === i ? e.target.checked : e.target.checked ? false : p.highlighted }))
                    )
                  }
                />
                <span>Tonjolkan sebagai “Paling dipilih”</span>
              </label>
            </ItemBox>
          ))}
        </Section>

        <Section show={activePage === "landing"} title="Cara Pesan" description="Langkah-langkah pemesanan.">
          {content.steps.map((step, i) => (
            <ItemBox key={i} title={`Langkah ${i + 1}`}>
              <Field label="Judul" value={step.title} onChange={(v) => patch("steps", content.steps.map((s, j) => (j === i ? { ...s, title: v } : s)))} />
              <Field label="Penjelasan" textarea value={step.description} onChange={(v) => patch("steps", content.steps.map((s, j) => (j === i ? { ...s, description: v } : s)))} />
            </ItemBox>
          ))}
        </Section>

        <Section
          show={activePage === "landing"} title="Testimoni"
          description="Hanya tampilkan testimoni asli yang sudah mendapat izin. Yang ada sekarang dummy."
          action={
            content.testimonials.length < 9 ? (
              <button type="button" className="admin-btn admin-btn-ghost" onClick={() => patch("testimonials", [...content.testimonials, { name: "", detail: "", quote: "" }])}>
                + Tambah Testimoni
              </button>
            ) : undefined
          }
        >
          {content.testimonials.map((t, i) => (
            <ItemBox
              key={i}
              title={`Testimoni ${i + 1}`}
              onRemove={content.testimonials.length > 1 ? () => patch("testimonials", content.testimonials.filter((_, j) => j !== i)) : undefined}
            >
              <div style={grid}>
                <Field label="Nama pasangan" value={t.name} onChange={(v) => patch("testimonials", content.testimonials.map((x, j) => (j === i ? { ...x, name: v } : x)))} />
                <Field label="Keterangan" value={t.detail} onChange={(v) => patch("testimonials", content.testimonials.map((x, j) => (j === i ? { ...x, detail: v } : x)))} placeholder="Kota / template yang dipakai" />
              </div>
              <Field label="Isi testimoni" textarea value={t.quote} onChange={(v) => patch("testimonials", content.testimonials.map((x, j) => (j === i ? { ...x, quote: v } : x)))} />
            </ItemBox>
          ))}
        </Section>

        <Section
          show={activePage === "landing"} title="FAQ"
          description="Pertanyaan yang sering ditanyakan calon pelanggan."
          action={
            content.faqs.length < 12 ? (
              <button type="button" className="admin-btn admin-btn-ghost" onClick={() => patch("faqs", [...content.faqs, { category: "Pembuatan", question: "", answer: "" }])}>
                + Tambah FAQ
              </button>
            ) : undefined
          }
        >
          {content.faqs.map((faq, i) => (
            <ItemBox
              key={i}
              collapsible
              defaultOpen={false}
              title={faq.question ? `FAQ ${i + 1}: ${faq.question}` : `FAQ ${i + 1}`}
              onRemove={content.faqs.length > 1 ? () => patch("faqs", content.faqs.filter((_, j) => j !== i)) : undefined}
            >
              <Field label="Kategori tab (Pembuatan / Fitur & Revisi)" value={faq.category} onChange={(v) => patch("faqs", content.faqs.map((x, j) => (j === i ? { ...x, category: v } : x)))} />
              <Field label="Pertanyaan" value={faq.question} onChange={(v) => patch("faqs", content.faqs.map((x, j) => (j === i ? { ...x, question: v } : x)))} />
              <Field label="Jawaban" textarea value={faq.answer} onChange={(v) => patch("faqs", content.faqs.map((x, j) => (j === i ? { ...x, answer: v } : x)))} />
            </ItemBox>
          ))}
        </Section>

        <Section
          show={activePage === "landing"}
          title="Section Vendor di Landing"
          description="Blok kemitraan di halaman utama yang mengantar ke /vendor. Isi halaman vendornya sendiri ada di tab Vendor."
        >
          <Field label="Judul section" value={content.partner.title} onChange={(v) => patch("partner", { ...content.partner, title: v })} />
          <Field label="Subjudul section" textarea value={content.partner.subtitle} onChange={(v) => patch("partner", { ...content.partner, subtitle: v })} />
        </Section>

        <Section
          show={activePage === "vendor"}
          title="Halaman Vendor & Reseller"
          description="Isi halaman khusus /vendor. Komisi dan syarat final belum ditetapkan — isi setelah diputuskan, jangan menjanjikan angka sebelum tertulis di sini."
        >
          <div style={grid}>
            <Field label="Judul halaman /vendor" value={content.partner.pageTitle} onChange={(v) => patch("partner", { ...content.partner, pageTitle: v })} />
          </div>
          <Field label="Subjudul halaman /vendor" textarea value={content.partner.pageSubtitle} onChange={(v) => patch("partner", { ...content.partner, pageSubtitle: v })} />
          <Field
            label="Komisi & harga khusus (perlu ditetapkan)"
            textarea
            value={content.partner.commission}
            onChange={(v) => patch("partner", { ...content.partner, commission: v })}
            helper="Tampil di kotak hijau halaman /vendor. Ganti placeholder ini dengan besaran komisi/harga khusus final setelah disepakati."
          />
          <Field label="Persen komisi untuk simulator (%)" value={String(content.partner.commissionRate)} onChange={(v) => patch("partner", { ...content.partner, commissionRate: Math.min(100, Number(v.replace(/[^0-9]/g, "")) || 0) })} placeholder="20" helper="Angka murni 0-100. Simulator membaca angka ini, bukan teks komisi di atas." />
          <Field label="Judul grid sorotan /vendor" value={content.partner.highlightsTitle} onChange={(v) => patch("partner", { ...content.partner, highlightsTitle: v })} />
          {content.partner.highlights.map((item, i) => (
            <ItemBox
              key={i}
              title={`Sorotan kemitraan ${i + 1}`}
              onRemove={content.partner.highlights.length > 1 ? () => patch("partner", { ...content.partner, highlights: content.partner.highlights.filter((_, j) => j !== i) }) : undefined}
            >
              <Field label="Judul" value={item.title} onChange={(v) => patch("partner", { ...content.partner, highlights: content.partner.highlights.map((x, j) => (j === i ? { ...x, title: v } : x)) })} />
              <Field label="Penjelasan" textarea value={item.description} onChange={(v) => patch("partner", { ...content.partner, highlights: content.partner.highlights.map((x, j) => (j === i ? { ...x, description: v } : x)) })} />
            </ItemBox>
          ))}
          {content.partner.highlights.length < 6 && (
            <button type="button" className="admin-btn admin-btn-ghost" onClick={() => patch("partner", { ...content.partner, highlights: [...content.partner.highlights, { title: "Sorotan baru", description: "" }] })}>
              + Tambah Sorotan
            </button>
          )}
          {content.partner.sections.map((section, i) => (
            <ItemBox
              key={i}
              collapsible defaultOpen={false} title={`Bagian ${i + 1}: ${section.title}`}
              onRemove={content.partner.sections.length > 1 ? () => patch("partner", { ...content.partner, sections: content.partner.sections.filter((_, j) => j !== i) }) : undefined}
            >
              <Field label="Judul bagian" value={section.title} onChange={(v) => patch("partner", { ...content.partner, sections: content.partner.sections.map((x, j) => (j === i ? { ...x, title: v } : x)) })} />
              <Field
                label="Isi bagian"
                textarea
                value={section.body}
                onChange={(v) => patch("partner", { ...content.partner, sections: content.partner.sections.map((x, j) => (j === i ? { ...x, body: v } : x)) })}
                helper="Satu baris per paragraf. Baris diawali '- ' tampil sebagai daftar poin."
              />
            </ItemBox>
          ))}
          {content.partner.sections.length < 10 && (
            <button type="button" className="admin-btn admin-btn-ghost" onClick={() => patch("partner", { ...content.partner, sections: [...content.partner.sections, { title: "Bagian baru", body: "" }] })}>
              + Tambah Bagian
            </button>
          )}
          {content.partner.faqs.map((faq, i) => (
            <ItemBox
              key={i}
              collapsible defaultOpen={false} title={faq.question ? `FAQ kemitraan ${i + 1}: ${faq.question}` : `FAQ kemitraan ${i + 1}`}
              onRemove={content.partner.faqs.length > 1 ? () => patch("partner", { ...content.partner, faqs: content.partner.faqs.filter((_, j) => j !== i) }) : undefined}
            >
              <Field label="Kategori tab (Komisi & Alur / Ketentuan)" value={faq.category} onChange={(v) => patch("partner", { ...content.partner, faqs: content.partner.faqs.map((x, j) => (j === i ? { ...x, category: v } : x)) })} />
              <Field label="Pertanyaan" value={faq.question} onChange={(v) => patch("partner", { ...content.partner, faqs: content.partner.faqs.map((x, j) => (j === i ? { ...x, question: v } : x)) })} />
              <Field label="Jawaban" textarea value={faq.answer} onChange={(v) => patch("partner", { ...content.partner, faqs: content.partner.faqs.map((x, j) => (j === i ? { ...x, answer: v } : x)) })} />
            </ItemBox>
          ))}
          {content.partner.faqs.length < 12 && (
            <button type="button" className="admin-btn admin-btn-ghost" onClick={() => patch("partner", { ...content.partner, faqs: [...content.partner.faqs, { category: "Komisi & Alur", question: "", answer: "" }] })}>
              + Tambah FAQ Kemitraan
            </button>
          )}
        </Section>

        <Section
          show={activePage === "blog"} title="Blog"
          description="Halaman /blog dan artikelnya. Artikel default adalah dummy realistis siap diganti. Slug menjadi alamat artikel, contoh /blog/memilih-template-undangan-digital."
        >
          <Field label="Judul halaman /blog" value={content.blog.title} onChange={(v) => patch("blog", { ...content.blog, title: v })} />
          <Field label="Subjudul halaman /blog" textarea value={content.blog.subtitle} onChange={(v) => patch("blog", { ...content.blog, subtitle: v })} />
          {content.blog.articles.map((article, i) => (
            <ItemBox
              key={i}
              collapsible defaultOpen={false} title={`Artikel ${i + 1}: ${article.title}`}
              onRemove={content.blog.articles.length > 1 ? () => patch("blog", { ...content.blog, articles: content.blog.articles.filter((_, j) => j !== i) }) : undefined}
            >
              <div style={grid}>
                <Field label="Slug (alamat artikel)" value={article.slug} onChange={(v) => patch("blog", { ...content.blog, articles: content.blog.articles.map((x, j) => (j === i ? { ...x, slug: v } : x)) })} />
                <Field label="Kategori" value={article.category} onChange={(v) => patch("blog", { ...content.blog, articles: content.blog.articles.map((x, j) => (j === i ? { ...x, category: v } : x)) })} />
                <Field label="Tanggal tampil" value={article.date} onChange={(v) => patch("blog", { ...content.blog, articles: content.blog.articles.map((x, j) => (j === i ? { ...x, date: v } : x)) })} />
              </div>
              <Field label="Judul artikel" value={article.title} onChange={(v) => patch("blog", { ...content.blog, articles: content.blog.articles.map((x, j) => (j === i ? { ...x, title: v } : x)) })} />
              <Field label="Ringkasan" textarea value={article.excerpt} onChange={(v) => patch("blog", { ...content.blog, articles: content.blog.articles.map((x, j) => (j === i ? { ...x, excerpt: v } : x)) })} />
              <Field
                label="Isi artikel"
                textarea
                value={article.body}
                helper="Baris kosong memisah paragraf. Gunakan ## untuk subjudul, ### untuk sub-poin, - untuk daftar poin, 1. untuk daftar bernomor, dan > untuk sorotan."
                onChange={(v) => patch("blog", { ...content.blog, articles: content.blog.articles.map((x, j) => (j === i ? { ...x, body: v } : x)) })}
              />
            </ItemBox>
          ))}
          {content.blog.articles.length < 24 && (
            <button type="button" className="admin-btn admin-btn-ghost" onClick={() => patch("blog", { ...content.blog, articles: [...content.blog.articles, { slug: `artikel-baru-${content.blog.articles.length + 1}`, category: "Panduan", title: "Judul artikel baru", excerpt: "", date: "", body: "" }] })}>
              + Tambah Artikel
            </button>
          )}
        </Section>

        <Section
          show={activePage === "about"} title="About Us"
          description="Halaman /about-us: cerita, nilai, dan bagian tambahan. Teks default dummy jujur siap direvisi."
        >
          <Field label="Judul halaman /about-us" value={content.about.title} onChange={(v) => patch("about", { ...content.about, title: v })} />
          <Field label="Subjudul halaman /about-us" textarea value={content.about.subtitle} onChange={(v) => patch("about", { ...content.about, subtitle: v })} />
          <Field
            label="Cerita kami"
            textarea
            value={content.about.story}
            helper="Baris kosong memisah paragraf. Baris diawali - menjadi daftar."
            onChange={(v) => patch("about", { ...content.about, story: v })}
          />
          <Field label="Judul grid nilai /about-us" value={content.about.valuesTitle} onChange={(v) => patch("about", { ...content.about, valuesTitle: v })} />
          {content.about.values.map((item, i) => (
            <ItemBox
              key={i}
              title={`Nilai ${i + 1}`}
              onRemove={content.about.values.length > 1 ? () => patch("about", { ...content.about, values: content.about.values.filter((_, j) => j !== i) }) : undefined}
            >
              <Field label="Judul" value={item.title} onChange={(v) => patch("about", { ...content.about, values: content.about.values.map((x, j) => (j === i ? { ...x, title: v } : x)) })} />
              <Field label="Penjelasan" textarea value={item.description} onChange={(v) => patch("about", { ...content.about, values: content.about.values.map((x, j) => (j === i ? { ...x, description: v } : x)) })} />
            </ItemBox>
          ))}
          {content.about.values.length < 8 && (
            <button type="button" className="admin-btn admin-btn-ghost" onClick={() => patch("about", { ...content.about, values: [...content.about.values, { title: "Nilai baru", description: "" }] })}>
              + Tambah Nilai
            </button>
          )}
          {content.about.sections.map((section, i) => (
            <ItemBox
              key={i}
              collapsible defaultOpen={false} title={`Bagian ${i + 1}: ${section.title}`}
              onRemove={content.about.sections.length > 1 ? () => patch("about", { ...content.about, sections: content.about.sections.filter((_, j) => j !== i) }) : undefined}
            >
              <Field label="Judul bagian" value={section.title} onChange={(v) => patch("about", { ...content.about, sections: content.about.sections.map((x, j) => (j === i ? { ...x, title: v } : x)) })} />
              <Field
                label="Isi bagian"
                textarea
                value={section.body}
                helper="Baris kosong memisah paragraf. Gunakan ## untuk subjudul, ### untuk sub-poin, - untuk daftar poin, 1. untuk daftar bernomor, dan > untuk sorotan."
                onChange={(v) => patch("about", { ...content.about, sections: content.about.sections.map((x, j) => (j === i ? { ...x, body: v } : x)) })}
              />
            </ItemBox>
          ))}
          {content.about.sections.length < 10 && (
            <button type="button" className="admin-btn admin-btn-ghost" onClick={() => patch("about", { ...content.about, sections: [...content.about.sections, { title: "Bagian baru", body: "" }] })}>
              + Tambah Bagian
            </button>
          )}
        </Section>

        <Section
          show={activePage === "contact"} title="Contact Us"
          description="Halaman /contact-us. Kanal kontaknya mengikuti section Kontak & Media Sosial di bawah; di sini judul, checklist sebelum chat, dan catatannya."
        >
          <Field label="Judul halaman /contact-us" value={content.contactPage.title} onChange={(v) => patch("contactPage", { ...content.contactPage, title: v })} />
          <Field label="Subjudul halaman /contact-us" textarea value={content.contactPage.subtitle} onChange={(v) => patch("contactPage", { ...content.contactPage, subtitle: v })} />
          {content.contactPage.checklist.map((item, i) => (
            <ItemBox
              key={i}
              title={`Checklist ${i + 1}`}
              onRemove={content.contactPage.checklist.length > 1 ? () => patch("contactPage", { ...content.contactPage, checklist: content.contactPage.checklist.filter((_, j) => j !== i) }) : undefined}
            >
              <Field label="Judul" value={item.title} onChange={(v) => patch("contactPage", { ...content.contactPage, checklist: content.contactPage.checklist.map((x, j) => (j === i ? { ...x, title: v } : x)) })} />
              <Field label="Penjelasan" textarea value={item.description} onChange={(v) => patch("contactPage", { ...content.contactPage, checklist: content.contactPage.checklist.map((x, j) => (j === i ? { ...x, description: v } : x)) })} />
            </ItemBox>
          ))}
          {content.contactPage.checklist.length < 8 && (
            <button type="button" className="admin-btn admin-btn-ghost" onClick={() => patch("contactPage", { ...content.contactPage, checklist: [...content.contactPage.checklist, { title: "Poin baru", description: "" }] })}>
              + Tambah Checklist
            </button>
          )}
          <Field label="Catatan bawah checklist" textarea value={content.contactPage.note} onChange={(v) => patch("contactPage", { ...content.contactPage, note: v })} />
        </Section>

        <Section show={activePage === "umum"} title="Kontak & Media Sosial" description="Nomor WhatsApp di sini mengisi semua tombol chat di landing. Kosongkan bila belum siap; tombol akan mengarah ke bagian Cara Pesan.">
          <div style={grid}>
            <Field
              label="Nomor WhatsApp"
              value={content.contact.whatsapp}
              onChange={(v) => patch("contact", { ...content.contact, whatsapp: v })}
              placeholder="6281234567890"
              helper="Format internasional tanpa tanda +, contoh 62812…"
            />
            <Field label="Email" value={content.contact.email} onChange={(v) => patch("contact", { ...content.contact, email: v })} placeholder="halo@contoh.id" />
            <Field label="URL Instagram" value={content.contact.instagram} onChange={(v) => patch("contact", { ...content.contact, instagram: v })} placeholder="https://instagram.com/…" />
            <Field label="URL TikTok" value={content.contact.tiktok} onChange={(v) => patch("contact", { ...content.contact, tiktok: v })} placeholder="https://tiktok.com/@…" />
            <Field label="Alamat (boleh kosong)" value={content.contact.address} onChange={(v) => patch("contact", { ...content.contact, address: v })} />
            <Field label="Jam operasional (boleh kosong)" value={content.contact.hours} onChange={(v) => patch("contact", { ...content.contact, hours: v })} placeholder="Senin–Sabtu 09.00–21.00 WIB" />
          </div>
        </Section>

        <Section show={activePage === "landing"} title="CTA Penutup" description="Panel hijau besar di bagian bawah landing.">
          <Field label="Judul" value={content.cta.title} onChange={(v) => patch("cta", { ...content.cta, title: v })} />
          <Field label="Subjudul" textarea value={content.cta.subtitle} onChange={(v) => patch("cta", { ...content.cta, subtitle: v })} />
        </Section>
      </div>

      <div
        style={{
          position: "sticky",
          bottom: 0,
          marginTop: "1.5rem",
          padding: "1rem 0",
          background: "var(--color-admin-bg, #f8fafc)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.75rem",
        }}
      >
        <span className="admin-p" role="status">
          {dirty
            ? "Ada perubahan belum disimpan (tanda • di tab halaman). Simpan sekali untuk semua halaman."
            : "Semua perubahan sudah tersimpan."}
        </span>
        <span style={{ display: "flex", gap: "0.75rem" }}>
          <button type="button" className="admin-btn admin-btn-ghost" onClick={load} disabled={saving}>
            Muat Ulang
          </button>
          <button type="button" className="admin-btn admin-btn-primary" onClick={save} disabled={saving}>
            {saving ? "Menyimpan…" : "Simpan Semua Perubahan"}
          </button>
        </span>
      </div>
    </div>
  );
}
