"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  filterVisibleFaqs,
  type LandingContent,
  type LandingFaq,
} from "@/lib/landing-content";
import { buildFaqSchema, serializeJsonLd } from "@/lib/seo-schema";
import {
  isPastEventDate,
  PAST_EVENT_DATE_MESSAGE,
  todayInJakarta,
} from "@/lib/lead-validation";
import { publicSignupEnabled } from "@/lib/onboarding";
import {
  hasWhatsappPanelAutoShown,
  markWhatsappPanelAutoShown,
  OPEN_WHATSAPP_PANEL_EVENT,
  type OpenWhatsappPanelDetail,
} from "@/lib/wa-panel";
import {
  buildTrackedWhatsappHref,
  captureUtmSource,
  trackWebsiteInquiry,
} from "@/lib/website-inquiry";
import { useToast } from "./Toast";
import { useDialog } from "@/lib/use-dialog";
import styles from "./page.module.css";
import "@/lib/display-fonts";
import BrandLogo from "@/components/BrandLogo";

const ENV_WHATSAPP = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/[^0-9]/g, "");

export const LANDING_NAV_LINKS = [
  { href: "/katalog", label: "Katalog" },
  { href: "/vendor", label: "Vendor" },
  { href: "/blog", label: "Blog" },
  { href: "/about-us", label: "Tentang" },
  { href: "/#faq", label: "FAQ" },
  { href: "/contact-us", label: "Kontak" },
];

export function useWhatsapp(content: LandingContent) {
  const whatsapp = ENV_WHATSAPP || content.contact.whatsapp;
  const waHref = (message?: string) =>
    whatsapp
      ? `https://wa.me/${whatsapp}${message ? `?text=${encodeURIComponent(message)}` : ""}`
      : "/contact-us";
  const waTarget = whatsapp ? "_blank" : undefined;
  const waRel = whatsapp ? "noopener noreferrer" : undefined;
  const trackWa = (
    targetKey: string,
    event?: React.MouseEvent<HTMLAnchorElement>,
    rawMessage?: string
  ) => {
    const utm = captureUtmSource();
    trackWebsiteInquiry({ eventType: "whatsapp_click", targetKey, utmSource: utm });
    if (event && whatsapp) {
      const sourceLabel =
        typeof window !== "undefined" ? window.location.pathname : "/";
      event.currentTarget.href = buildTrackedWhatsappHref({
        phone: whatsapp,
        text: rawMessage || "Halo Ulemika, saya ingin konsultasi undangan digital.",
        sourceLabel,
        utmSource: utm,
      });
    }
  };
  return { whatsapp, waHref, waTarget, waRel, trackWa };
}

function Icon({ path }: { path: string }) {
  return (
    <svg viewBox="-1 -1 26 26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

/**
 * Lead forms (order + partner). Submit stores the submission through the
 * validated /api/leads route (admin reads it at /admin/leads); WhatsApp is
 * the follow-up channel when a number is configured. If storage is not
 * active yet the form says so honestly and offers copying the summary —
 * it never claims data was recorded when it was not.
 */
type LeadState =
  | { phase: "idle" }
  | { phase: "sending" }
  | { phase: "saved"; summary: string }
  | { phase: "failed"; summary: string; message: string };

async function submitLead(
  payload: Record<string, string>
): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const response = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    if (!response.ok) {
      return { ok: false, message: body?.error || "Gagal menyimpan kiriman. Coba lagi." };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: "Koneksi bermasalah. Kiriman belum tersimpan." };
  }
}

function LeadResult({
  state,
  whatsapp,
  waHref,
}: {
  state: LeadState;
  whatsapp: string;
  waHref: (message?: string) => string;
}) {
  if (state.phase === "idle" || state.phase === "sending" || !whatsapp) return null;
  return (
    <div style={{ marginTop: 14, display: "flex", gap: 10, flexWrap: "wrap" }}>
      <a
        className={styles.btnPrimary}
        href={waHref(state.summary)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => {
          const utm = captureUtmSource();
          trackWebsiteInquiry({ eventType: "whatsapp_click", targetKey: "lead-form", utmSource: utm });
          if (whatsapp) {
            e.currentTarget.href = buildTrackedWhatsappHref({
              phone: whatsapp,
              text: state.summary,
              sourceLabel: typeof window !== "undefined" ? window.location.pathname : "/",
              utmSource: utm,
            });
          }
        }}
      >
        Lanjut via WhatsApp →
      </a>
    </div>
  );
}

function Honeypot({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div aria-hidden="true" style={{ position: "absolute", left: -9999, width: 1, height: 1, overflow: "hidden" }}>
      <label>
        Website
        <input type="text" tabIndex={-1} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} />
      </label>
    </div>
  );
}

export function UlemikaOrderForm({
  content,
  submitLabel = "Jadwalkan Konsultasi Gratis",
  defaultPackage,
  defaultTemplate,
  source = "landing",
}: {
  content: LandingContent;
  submitLabel?: string;
  defaultPackage?: string;
  defaultTemplate?: string;
  source?: string;
}) {
  const { whatsapp, waHref } = useWhatsapp(content);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [couple, setCouple] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [themeCategory, setThemeCategory] = useState("Modern Minimalis");
  // Default harus cocok dengan opsi paket CMS agar yang tercatat sama
  // dengan yang dilihat pengunjung (Batch 3: literal "Premium" lama tidak
  // cocok opsi "Paket Premium").
  const [pkg, setPkg] = useState(
    content.packages.find((p) => p.name === defaultPackage)?.name ??
      content.packages.find((p) => p.highlighted)?.name ??
      content.packages[0]?.name ??
      ""
  );
  const [templateName, setTemplateName] = useState(
    content.templates.find(
      (t) => t.version === defaultTemplate || t.name === defaultTemplate
    )?.name ?? ""
  );
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<LeadState>({ phase: "idle" });
  const { showToast, toastNode } = useToast();
  const baseId = useId();
  const today = todayInJakarta();
  const dateWarning = eventDate && isPastEventDate(eventDate, today)
    ? PAST_EVENT_DATE_MESSAGE
    : "";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      showToast("warning", "Nama lengkap dan nomor WhatsApp wajib diisi.");
      document.getElementById(`${baseId}-${name.trim() ? "phone" : "name"}`)?.focus();
      return;
    }
    if (dateWarning) {
      showToast("warning", dateWarning);
      document.getElementById(`${baseId}-date`)?.focus();
      return;
    }
    const summary = [
      `Halo Ulemika, saya ingin membuat undangan digital.`,
      `Nama: ${name || "-"}`,
      `Pasangan: ${couple || "-"}`,
      `Tanggal Acara: ${eventDate || "-"}`,
      `Kategori Tema: ${themeCategory}`,
      templateName ? `Template Pilihan: ${templateName}` : "",
      `Paket: ${pkg}`,
      phone ? `No. WhatsApp: ${phone}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    setState({ phase: "sending" });
    const result = await submitLead({
      kind: "order",
      source,
      name,
      whatsapp: phone,
      couple,
      eventDate,
      themeCategory,
      packageName: pkg,
      ...(templateName ? { templateName } : {}),
      website,
    });
    if (result.ok) {
      setState({ phase: "saved", summary });
      showToast(
        "success",
        whatsapp
          ? "Terima kasih, datamu sudah tersimpan. Lanjutkan lewat WhatsApp agar langsung terhubung dengan tim kami."
          : "Terima kasih, datamu sudah tersimpan. Tim kami akan menghubungimu lewat nomor WhatsApp yang kamu isi."
      );
    } else {
      setState({ phase: "failed", summary, message: result.message });
      showToast("error", result.message);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate style={{ position: "relative" }}>
      {toastNode}
      <Honeypot value={website} onChange={setWebsite} />
      <div className={styles.formGrid}>
        <div>
          <label className={styles.formLabel} htmlFor={`${baseId}-name`}>Nama Lengkap</label>
          <input id={`${baseId}-name`} className={styles.formInput} type="text" required placeholder="Contoh: Alya Putri" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className={styles.formLabel} htmlFor={`${baseId}-phone`}>Nomor WhatsApp</label>
          <input id={`${baseId}-phone`} className={styles.formInput} type="tel" required placeholder="+62 812-xxxx-xxxx" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div>
          <label className={styles.formLabel} htmlFor={`${baseId}-couple`}>Nama Mempelai</label>
          <input id={`${baseId}-couple`} className={styles.formInput} type="text" placeholder="Alya & Bima" value={couple} onChange={(e) => setCouple(e.target.value)} />
        </div>
        <div>
          <label className={styles.formLabel} htmlFor={`${baseId}-date`}>Tanggal Acara</label>
          <input
            id={`${baseId}-date`}
            className={`${styles.formInput}${dateWarning ? ` ${styles.formInputWarning}` : ""}`}
            type="date"
            min={today}
            value={eventDate}
            aria-invalid={dateWarning ? true : undefined}
            aria-describedby={dateWarning ? `${baseId}-date-warning` : undefined}
            onChange={(e) => setEventDate(e.target.value)}
          />
          {dateWarning && (
            <p id={`${baseId}-date-warning`} className={styles.formFieldWarning} role="alert">
              {dateWarning}
            </p>
          )}
        </div>
        <div>
          <label className={styles.formLabel} htmlFor={`${baseId}-theme`}>Gaya Tema</label>
          <select id={`${baseId}-theme`} className={styles.formSelect} value={themeCategory} onChange={(e) => setThemeCategory(e.target.value)}>
            <option value="Modern Minimalis">Modern Minimalis</option>
            <option value="Adat Nusantara">Adat Nusantara</option>
            <option value="Floral Romantis">Floral Romantis</option>
            <option value="Luxury & Sinematik">Luxury &amp; Sinematik</option>
            <option value="Islami & Syar'i">Islami &amp; Syar&apos;i</option>
            <option value="Klasik & Vintage">Klasik &amp; Vintage</option>
          </select>
        </div>
        <div>
          <label className={styles.formLabel} htmlFor={`${baseId}-pkg`}>Pilihan Paket</label>
          <select id={`${baseId}-pkg`} className={styles.formSelect} value={pkg} onChange={(e) => setPkg(e.target.value)}>
            {content.packages.map((p) => (
              <option key={p.name} value={p.name}>{p.name} ({p.price})</option>
            ))}
          </select>
        </div>
        <div className={styles.formFieldFull}>
          <label className={styles.formLabel} htmlFor={`${baseId}-template`}>Template Pilihan (opsional)</label>
          <select id={`${baseId}-template`} className={styles.formSelect} value={templateName} onChange={(e) => setTemplateName(e.target.value)}>
            <option value="">Belum menentukan</option>
            {content.templates.map((t) => (
              <option key={t.version} value={t.name}>{t.name}</option>
            ))}
          </select>
        </div>
        <div className={styles.formFieldFull}>
          <button type="submit" className={styles.btnPrimary} style={{ width: "100%" }} disabled={state.phase === "sending"}>
            {state.phase === "sending" ? "Menyimpan…" : submitLabel}
          </button>
        </div>
      </div>
      <LeadResult state={state} whatsapp={whatsapp} waHref={waHref}/>
    </form>
  );
}

/**
 * Form CTA penutup homepage. Customer mengisi form langsung di CTA;
 * kiriman tersimpan lewat /api/leads (dibaca admin di /admin/leads) dan,
 * bila nomor WhatsApp Ulemika terisi di CMS/env, WhatsApp langsung dibuka
 * dengan pesan yang sudah terisi ringkasan form. Nomor tidak pernah
 * dikarang: selama kosong, form hanya menyimpan kiriman dan tim
 * menghubungi nomor WhatsApp yang diisi customer.
 */
export function CtaWhatsappForm({ content }: { content: LandingContent }) {
  const { whatsapp, waHref } = useWhatsapp(content);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [couple, setCouple] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [pkg, setPkg] = useState(
    content.packages.find((p) => p.highlighted)?.name ??
      content.packages[0]?.name ??
      ""
  );
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<LeadState>({ phase: "idle" });
  const { showToast, toastNode } = useToast();
  const baseId = useId();
  const today = todayInJakarta();
  const dateWarning = eventDate && isPastEventDate(eventDate, today)
    ? PAST_EVENT_DATE_MESSAGE
    : "";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      showToast("warning", "Nama lengkap dan nomor WhatsApp wajib diisi.");
      document.getElementById(`${baseId}-${name.trim() ? "phone" : "name"}`)?.focus();
      return;
    }
    if (dateWarning) {
      showToast("warning", dateWarning);
      document.getElementById(`${baseId}-date`)?.focus();
      return;
    }
    const summary = [
      `Halo Ulemika, saya ingin membuat undangan digital.`,
      `Nama: ${name || "-"}`,
      `Pasangan: ${couple || "-"}`,
      `Tanggal Acara: ${eventDate || "-"}`,
      `Paket: ${pkg}`,
      phone ? `No. WhatsApp: ${phone}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    // Buka WhatsApp langsung dari gestur submit agar tidak diblokir
    // popup blocker; penyimpanan lead menyusul dan hasilnya dilaporkan
    // apa adanya lewat toast.
    if (whatsapp) {
      window.open(waHref(summary), "_blank", "noopener,noreferrer");
    }
    setState({ phase: "sending" });
    const result = await submitLead({
      kind: "order",
      source: "landing-cta",
      name,
      whatsapp: phone,
      couple,
      eventDate,
      packageName: pkg,
      website,
    });
    if (result.ok) {
      setState({ phase: "saved", summary });
      showToast(
        "success",
        whatsapp
          ? "Terima kasih, datamu sudah tersimpan dan WhatsApp dibuka dengan pesan yang sudah terisi."
          : "Terima kasih, datamu sudah tersimpan. Tim kami akan menghubungimu lewat nomor WhatsApp yang kamu isi."
      );
    } else {
      setState({ phase: "failed", summary, message: result.message });
      showToast(
        "error",
        whatsapp
          ? `WhatsApp sudah dibuka, tetapi kiriman belum tersimpan: ${result.message}`
          : result.message
      );
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate style={{ position: "relative" }}>
      {toastNode}
      <Honeypot value={website} onChange={setWebsite} />
      <div className={styles.formGrid}>
        <div>
          <label className={styles.formLabel} htmlFor={`${baseId}-name`}>Nama Lengkap</label>
          <input id={`${baseId}-name`} className={styles.formInput} type="text" required placeholder="Contoh: Alya Putri" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className={styles.formLabel} htmlFor={`${baseId}-phone`}>Nomor WhatsApp</label>
          <input id={`${baseId}-phone`} className={styles.formInput} type="tel" required placeholder="+62 812-xxxx-xxxx" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div>
          <label className={styles.formLabel} htmlFor={`${baseId}-couple`}>Nama Mempelai</label>
          <input id={`${baseId}-couple`} className={styles.formInput} type="text" placeholder="Alya & Bima" value={couple} onChange={(e) => setCouple(e.target.value)} />
        </div>
        <div>
          <label className={styles.formLabel} htmlFor={`${baseId}-date`}>Tanggal Acara</label>
          <input
            id={`${baseId}-date`}
            className={`${styles.formInput}${dateWarning ? ` ${styles.formInputWarning}` : ""}`}
            type="date"
            min={today}
            value={eventDate}
            aria-invalid={dateWarning ? true : undefined}
            aria-describedby={dateWarning ? `${baseId}-date-warning` : undefined}
            onChange={(e) => setEventDate(e.target.value)}
          />
          {dateWarning && (
            <p id={`${baseId}-date-warning`} className={styles.formFieldWarning} role="alert">
              {dateWarning}
            </p>
          )}
        </div>
        <div className={styles.formFieldFull}>
          <label className={styles.formLabel} htmlFor={`${baseId}-pkg`}>Pilihan Paket</label>
          <select id={`${baseId}-pkg`} className={styles.formSelect} value={pkg} onChange={(e) => setPkg(e.target.value)}>
            {content.packages.map((p) => (
              <option key={p.name} value={p.name}>{p.name} ({p.price})</option>
            ))}
          </select>
        </div>
        <div className={styles.formFieldFull}>
          <button type="submit" className={styles.btnPrimary} style={{ width: "100%" }} disabled={state.phase === "sending"}>
            {state.phase === "sending"
              ? "Menyimpan…"
              : whatsapp
                ? "Kirim via WhatsApp →"
                : "Mulai Konsultasi →"}
          </button>
          <p className={styles.ctaFormNote}>
            {whatsapp
              ? "Pesanmu terisi otomatis di WhatsApp, tinggal tekan kirim."
              : "Isi form ini, tim kami akan menghubungimu lewat WhatsApp."}
          </p>
        </div>
      </div>
      <LeadResult state={state} whatsapp={whatsapp} waHref={waHref}/>
    </form>
  );
}

const BUSINESS_TYPES = [
  "Wedding Organizer",
  "Fotografer / Videografer",
  "MUA",
  "Dekorasi / Catering / Venue",
  "Percetakan / Suvenir",
  "Reseller Undangan Digital",
  "Lainnya",
];

/** Partner application form for /vendor — business data, stored as a lead. */
export function UlemikaPartnerForm({ content }: { content: LandingContent }) {
  const { whatsapp, waHref } = useWhatsapp(content);
  const [businessName, setBusinessName] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [businessType, setBusinessType] = useState(BUSINESS_TYPES[0]);
  const [monthlyClients, setMonthlyClients] = useState("1–5 klien");
  const [partnerPath, setPartnerPath] = useState("Belum tahu, minta dibantu memilih");
  const [note, setNote] = useState("");
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<LeadState>({ phase: "idle" });
  const { showToast, toastNode } = useToast();
  const baseId = useId();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const requiredFields: Array<[string, string, string]> = [
      [businessName, "business", "Nama usaha"],
      [name, "name", "Nama penanggung jawab"],
      [phone, "phone", "Nomor WhatsApp"],
      [city, "city", "Kota layanan"],
    ];
    const missing = requiredFields.find(([value]) => !value.trim());
    if (missing) {
      showToast("warning", `${missing[2]} wajib diisi.`);
      document.getElementById(`${baseId}-${missing[1]}`)?.focus();
      return;
    }
    const summary = [
      `Halo Ulemika, saya ingin mengajukan kemitraan vendor/reseller.`,
      `Nama Usaha: ${businessName || "-"}`,
      `Penanggung Jawab: ${name || "-"}`,
      `Jenis Usaha: ${businessType}`,
      `Kota Layanan: ${city || "-"}`,
      `Perkiraan Klien/Bulan: ${monthlyClients}`,
      `Jalur Kemitraan: ${partnerPath}`,
      phone ? `No. WhatsApp: ${phone}` : "",
      note ? `Catatan: ${note}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    setState({ phase: "sending" });
    const result = await submitLead({
      kind: "partner",
      source: "vendor",
      name,
      whatsapp: phone,
      businessName,
      city,
      businessType,
      monthlyClients,
      partnerPath,
      note,
      website,
    });
    if (result.ok) {
      setState({ phase: "saved", summary });
      showToast(
        "success",
        whatsapp
          ? "Terima kasih, pengajuanmu sudah tersimpan. Lanjutkan lewat WhatsApp agar langsung terhubung dengan tim kami."
          : "Terima kasih, pengajuanmu sudah tersimpan. Tim kami akan menghubungimu lewat nomor WhatsApp yang kamu isi."
      );
    } else {
      setState({ phase: "failed", summary, message: result.message });
      showToast("error", result.message);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate style={{ position: "relative" }}>
      {toastNode}
      <Honeypot value={website} onChange={setWebsite} />
      <div className={styles.formGrid}>
        <div>
          <label className={styles.formLabel} htmlFor={`${baseId}-business`}>Nama Usaha / WO</label>
          <input id={`${baseId}-business`} className={styles.formInput} type="text" required placeholder="Contoh: Kirana Wedding Organizer" value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
        </div>
        <div>
          <label className={styles.formLabel} htmlFor={`${baseId}-name`}>Nama Penanggung Jawab</label>
          <input id={`${baseId}-name`} className={styles.formInput} type="text" required placeholder="Contoh: Kirana Putri" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className={styles.formLabel} htmlFor={`${baseId}-phone`}>Nomor WhatsApp</label>
          <input id={`${baseId}-phone`} className={styles.formInput} type="tel" required placeholder="+62 812-xxxx-xxxx" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div>
          <label className={styles.formLabel} htmlFor={`${baseId}-city`}>Kota Layanan</label>
          <input id={`${baseId}-city`} className={styles.formInput} type="text" required placeholder="Contoh: Jakarta & sekitarnya" value={city} onChange={(e) => setCity(e.target.value)} />
        </div>
        <div>
          <label className={styles.formLabel} htmlFor={`${baseId}-type`}>Jenis Usaha</label>
          <select id={`${baseId}-type`} className={styles.formSelect} value={businessType} onChange={(e) => setBusinessType(e.target.value)}>
            {BUSINESS_TYPES.map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={styles.formLabel} htmlFor={`${baseId}-clients`}>Perkiraan Klien per Bulan</label>
          <select id={`${baseId}-clients`} className={styles.formSelect} value={monthlyClients} onChange={(e) => setMonthlyClients(e.target.value)}>
            <option value="1–5 klien">1–5 klien</option>
            <option value="6–10 klien">6–10 klien</option>
            <option value="11–20 klien">11–20 klien</option>
            <option value="Lebih dari 20 klien">Lebih dari 20 klien</option>
          </select>
        </div>
        <div className={styles.formFieldFull}>
          <label className={styles.formLabel} htmlFor={`${baseId}-path`}>Jalur Kemitraan</label>
          <select id={`${baseId}-path`} className={styles.formSelect} value={partnerPath} onChange={(e) => setPartnerPath(e.target.value)}>
            <option value="Belum tahu, minta dibantu memilih">Belum tahu, minta dibantu memilih</option>
            <option value="Mitra Referral — dibuatkan tim">Mitra Referral — dibuatkan tim</option>
            <option value="Vendor Self-Serve — buat sendiri">Vendor Self-Serve — buat sendiri</option>
          </select>
        </div>
        <div className={styles.formFieldFull}>
          <label className={styles.formLabel} htmlFor={`${baseId}-note`}>Catatan (opsional)</label>
          <textarea id={`${baseId}-note`} className={styles.formInput} rows={2} placeholder="Kanal promosi yang biasa kamu pakai, pertanyaan soal skema, dll." value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <div className={styles.formFieldFull}>
          <button type="submit" className={styles.btnPrimary} style={{ width: "100%" }} disabled={state.phase === "sending"}>
            {state.phase === "sending" ? "Menyimpan…" : "Kirim Pengajuan Mitra"}
          </button>
        </div>
      </div>
      <LeadResult state={state} whatsapp={whatsapp} waHref={waHref}/>
    </form>
  );
}

type MenuKey = "solusi" | "perusahaan" | null;

type NavMenuItem = {
  href: string;
  label: string;
  iconPath: string;
  badge?: { text: string; tone: "new" | "updated" };
};

type NavGroup = {
  title: string;
  items: NavMenuItem[];
};

const SOLUSI_STYLE_ITEMS: NavMenuItem[] = [
  {
    href: "/katalog?kategori=Minimalis",
    label: "Minimalis",
    iconPath: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  },
  {
    href: "/katalog?kategori=Adat",
    label: "Adat Nusantara",
    iconPath: "M3 20h18M5 20V10l7-5 7 5v10M10 20v-5h4v5",
  },
  {
    href: "/katalog?kategori=Mewah",
    label: "Mewah",
    iconPath: "M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z",
  },
  {
    href: "/katalog?kategori=Sinematik+Video",
    label: "Sinematik Video",
    iconPath: "M23 7l-7 5 7 5V7zM14 5H3a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z",
  },
  {
    href: "/katalog?foto=0",
    label: "Tema Tanpa Foto",
    iconPath: "M12 21s-7-4.6-9.5-9A5.5 5.5 0 0 1 12 6.5 5.5 5.5 0 0 1 21.5 12C19 16.4 12 21 12 21z",
  },
];

const SOLUSI_PARTNER_ITEMS: NavMenuItem[] = [
  {
    href: "/vendor",
    label: "Wedding Organizer",
    iconPath:
      "M17 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM20 8v6M23 11h-6",
  },
  {
    href: "/vendor",
    label: "Vendor Fotografi",
    iconPath:
      "M21 18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h3l2-2.5h4L16 7h3a2 2 0 0 1 2 2zM12 16a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z",
  },
  {
    href: "/vendor",
    label: "Reseller Undangan",
    iconPath: "M3 9l9-5 9 5-9 5-9-5zM5 13l7 4 7-4M5 17l7 4 7-4",
  },
];

const PERUSAHAAN_ITEMS: NavMenuItem[] = [
  {
    href: "/about-us",
    label: "Tentang Kami",
    iconPath:
      "M17 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM21 20v-2a4 4 0 0 0-3-3.85M16 3.15a4 4 0 0 1 0 7.7",
  },
  {
    href: "/vendor",
    label: "Kemitraan Vendor",
    iconPath:
      "M16 20v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M8.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 8v6M22 11h-6",
  },
  {
    href: "/contact-us",
    label: "Hubungi Kami",
    iconPath: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  },
];

const TOP_MENU_ICONS: Record<Exclude<MenuKey, null> | "katalog" | "blog" | "portofolio", string> = {
  katalog: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  solusi: "M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z",
  blog:
    "M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z",
  portofolio: "M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z",
  perusahaan: "M3 21h18M5 21V7l8-4v18M19 21V11l-6-4M9 9h.01M9 13h.01M9 17h.01",
};

function MobileNavDropdown({
  label,
  iconPath,
  expanded,
  onToggle,
  groups,
  onNavigate,
}: {
  label: string;
  iconPath: string;
  expanded: boolean;
  onToggle: () => void;
  groups: NavGroup[];
  onNavigate: () => void;
}) {
  return (
    <div className={styles.mobileNavGroup}>
      <button
        type="button"
        className={`${styles.mobileDropBtn} ${expanded ? styles.mobileDropBtnActive : ""}`}
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <span className={styles.mobileItemLeft}>
          <span className={styles.megaItemIcon}>
            <Icon path={iconPath} />
          </span>
          <span>{label}</span>
        </span>
        <svg className={styles.navChevron} viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M2.5 4.5 6 8l3.5-3.5" />
        </svg>
      </button>
      {expanded && (
        <div className={styles.mobileSubMenu}>
          {groups.map((group) => (
            <div key={group.title || "default"} className={styles.mobileSubSection}>
              {group.title && <p className={styles.mobileSubGroupTitle}>{group.title}</p>}
              {group.items.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  className={styles.mobileSubLink}
                  onClick={onNavigate}
                >
                  <span className={styles.mobileSubIcon}>
                    <Icon path={item.iconPath} />
                  </span>
                  <span>{item.label}</span>
                  {item.badge && (
                    <span
                      className={
                        item.badge.tone === "new"
                          ? styles.megaBadgeNew
                          : styles.megaBadgeUpdated
                      }
                    >
                      {item.badge.text}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function LandingNav({ content }: { content: LandingContent }) {
  const { whatsapp, waHref, waTarget, waRel } = useWhatsapp(content);
  const consultWaHref = waHref(
    "Halo Ulemika, saya ingin konsultasi gratis mengenai undangan pernikahan digital."
  );
  const [activeMenu, setActiveMenu] = useState<MenuKey>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSection, setMobileSection] = useState<MenuKey>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const orderModalRef = useRef<HTMLDivElement | null>(null);
  useDialog(orderModalRef, modalOpen, () => setModalOpen(false));
  const [scrolled, setScrolled] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  const toggleMobileSection = (key: Exclude<MenuKey, null>) => {
    setMobileSection((prev) => (prev === key ? null : key));
  };

  const closeAllMenus = () => {
    setActiveMenu(null);
    setMobileOpen(false);
    setMobileSection(null);
  };

  const openMenu = (key: Exclude<MenuKey, null>) => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setActiveMenu(key);
  };

  const scheduleCloseMenu = () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => {
      setActiveMenu(null);
      closeTimerRef.current = null;
    }, 140);
  };

  const cancelCloseMenu = () => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen || modalOpen ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveMenu(null);
        setMobileOpen(false);
        setModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen, modalOpen]);

  const toggleMenu = (key: Exclude<MenuKey, null>) => {
    setActiveMenu((prev) => (prev === key ? null : key));
  };

  return (
    <>
      <a
        href="#konten-utama"
        className={styles.skipLink}
        onClick={(e) => {
          const main = document.getElementById("konten-utama") ?? document.querySelector("main");
          if (main instanceof HTMLElement) {
            e.preventDefault();
            main.tabIndex = -1;
            main.focus();
            main.scrollIntoView();
          }
        }}
      >
        Lewati ke konten
      </a>

      {activeMenu && (
        <div
          className={styles.navBackdrop}
          aria-hidden="true"
          onClick={() => setActiveMenu(null)}
        />
      )}

      <header
        className={`${styles.nav} ${scrolled ? styles.navScrolled : ""}`}
        onMouseLeave={scheduleCloseMenu}
      >
        <div className={styles.navInner}>
          <Link href="/" className={styles.logo} aria-label="Ulemika — beranda" onClick={() => setActiveMenu(null)}>
            <BrandLogo variant="mark" tone="berwarna" height={34} alt="" />
            <span className={styles.logoWordmark}>ulemika</span>
          </Link>

          <nav className={styles.navLinks} aria-label="Navigasi utama">
            <button
              type="button"
              className={`${styles.navDropBtn} ${activeMenu === "solusi" ? styles.navDropBtnActive : ""}`}
              aria-expanded={activeMenu === "solusi"}
              onMouseEnter={() => openMenu("solusi")}
              onClick={() => toggleMenu("solusi")}
            >
              Solusi
              <svg className={styles.navChevron} viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <path d="M2.5 4.5 6 8l3.5-3.5" />
              </svg>
            </button>

            <Link
              href="/katalog"
              className={styles.navLink}
              onMouseEnter={() => setActiveMenu(null)}
              onClick={() => setActiveMenu(null)}
            >
              Katalog
            </Link>

            <Link
              href="/blog"
              className={styles.navLink}
              onMouseEnter={() => setActiveMenu(null)}
              onClick={() => setActiveMenu(null)}
            >
              Blog &amp; Artikel
            </Link>

            <div
              className={styles.navGroupRelative}
              onMouseEnter={() => openMenu("perusahaan")}
              onMouseLeave={scheduleCloseMenu}
            >
              <button
                type="button"
                className={`${styles.navDropBtn} ${activeMenu === "perusahaan" ? styles.navDropBtnActive : ""}`}
                aria-expanded={activeMenu === "perusahaan"}
                onClick={() => toggleMenu("perusahaan")}
              >
                Perusahaan
                <svg className={styles.navChevron} viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                  <path d="M2.5 4.5 6 8l3.5-3.5" />
                </svg>
              </button>
              {activeMenu === "perusahaan" && (
                <div className={styles.megaCompactDrop} onMouseEnter={cancelCloseMenu}>
                  <div className={styles.megaItemList}>
                    {PERUSAHAAN_ITEMS.map((item) => (
                      <Link
                        key={item.label}
                        href={item.href}
                        className={styles.megaItem}
                        onClick={() => setActiveMenu(null)}
                      >
                        <span className={styles.megaItemIcon}><Icon path={item.iconPath} /></span>
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </nav>

          <div className={styles.navActions}>
            <Link href="/login" className={styles.navLink} onClick={closeAllMenus}>
              Masuk
            </Link>
            {publicSignupEnabled() && (
              <Link href="/login?intent=starter" className={styles.btnSmall} onClick={closeAllMenus}>
                Daftar Vendor
              </Link>
            )}
            {whatsapp ? (
              <a
                href={consultWaHref}
                target={waTarget}
                rel={waRel}
                className={styles.btnSmall}
                onClick={closeAllMenus}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style={{ flexShrink: 0 }} aria-hidden="true">
                  <path d={WHATSAPP_ICON_PATH} />
                </svg>
                <span>Konsultasi Gratis</span>
              </a>
            ) : (
              <button
                type="button"
                className={styles.btnSmall}
                onClick={() => {
                  closeAllMenus();
                  setModalOpen(true);
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style={{ flexShrink: 0 }} aria-hidden="true">
                  <path d={WHATSAPP_ICON_PATH} />
                </svg>
                <span>Konsultasi Gratis</span>
              </button>
            )}
            <button
              type="button"
              className={styles.burger}
              aria-label={mobileOpen ? "Tutup menu" : "Buka menu"}
              aria-expanded={mobileOpen}
              onClick={() => {
                setMobileOpen((v) => !v);
                setMobileSection(null);
              }}
            >
              {mobileOpen ? (
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M5 5l10 10M15 5l-10 10" />
                </svg>
              ) : (
                <>
                  <span /><span /><span />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mega Menu: Solusi */}
        {activeMenu === "solusi" && (
          <div className={styles.megaMenu} onMouseEnter={cancelCloseMenu}>
            <div className={`${styles.container} ${styles.megaGrid3}`}>
              <div>
                <p className={styles.megaColTitle}>Berdasarkan Gaya Pernikahan</p>
                <div className={styles.megaItemList}>
                  {SOLUSI_STYLE_ITEMS.map((item) => (
                    <Link
                      key={item.label}
                      href={item.href}
                      className={styles.megaItem}
                      onClick={() => setActiveMenu(null)}
                    >
                      <span className={styles.megaItemIcon}><Icon path={item.iconPath} /></span>
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
              <div>
                <p className={styles.megaColTitle}>Untuk Mitra &amp; Bisnis</p>
                <div className={styles.megaItemList}>
                  {SOLUSI_PARTNER_ITEMS.map((item) => (
                    <Link
                      key={item.label}
                      href={item.href}
                      className={styles.megaItem}
                      onClick={() => setActiveMenu(null)}
                    >
                      <span className={styles.megaItemIcon}><Icon path={item.iconPath} /></span>
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
              <div className={styles.megaFeaturedCard}>
                <span className={styles.eyebrow} style={{ marginBottom: 0 }}>
                  <span className={styles.eyebrowDot} /> Studi Kasus
                </span>
                <p className={styles.megaFeaturedTitle}>
                  Cara pasangan membagikan satu tautan undangan lengkap dengan RSVP &amp; QRIS dalam hitungan menit.
                </p>
                <Link href="/blog" className={styles.btnOutline} style={{ alignSelf: "flex-start", padding: "8px 16px" }} onClick={() => setActiveMenu(null)}>
                  Baca Panduan →
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Mobile Drawer */}
        {mobileOpen && (
          <nav className={styles.mobileMenu} aria-label="Menu seluler">
            <MobileNavDropdown
              label="Solusi"
              iconPath={TOP_MENU_ICONS.solusi}
              expanded={mobileSection === "solusi"}
              onToggle={() => toggleMobileSection("solusi")}
              groups={[
                { title: "Gaya Pernikahan", items: SOLUSI_STYLE_ITEMS },
                { title: "Mitra & Bisnis", items: SOLUSI_PARTNER_ITEMS },
              ]}
              onNavigate={closeAllMenus}
            />

            <Link href="/katalog" className={styles.mobileNavLink} onClick={closeAllMenus}>
              <span className={styles.mobileItemLeft}>
                <span className={styles.megaItemIcon}>
                  <Icon path={TOP_MENU_ICONS.katalog} />
                </span>
                <span>Katalog</span>
              </span>
            </Link>

            <Link href="/blog" className={styles.mobileNavLink} onClick={closeAllMenus}>
              <span className={styles.mobileItemLeft}>
                <span className={styles.megaItemIcon}>
                  <Icon path={TOP_MENU_ICONS.blog} />
                </span>
                <span>Blog &amp; Artikel</span>
              </span>
            </Link>

            <MobileNavDropdown
              label="Perusahaan"
              iconPath={TOP_MENU_ICONS.perusahaan}
              expanded={mobileSection === "perusahaan"}
              onToggle={() => toggleMobileSection("perusahaan")}
              groups={[{ title: "", items: PERUSAHAAN_ITEMS }]}
              onNavigate={closeAllMenus}
            />

            <Link href="/login" className={styles.mobileNavLink} onClick={closeAllMenus}>
              <span className={styles.mobileItemLeft}><span>Masuk</span></span>
            </Link>
            {publicSignupEnabled() && (
              <Link href="/login?intent=starter" className={styles.mobileNavLink} onClick={closeAllMenus}>
                <span className={styles.mobileItemLeft}><span>Daftar Vendor</span></span>
              </Link>
            )}
            {whatsapp ? (
              <a
                href={consultWaHref}
                target={waTarget}
                rel={waRel}
                className={styles.btnPrimary}
                style={{ marginTop: 10 }}
                onClick={closeAllMenus}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" style={{ flexShrink: 0 }} aria-hidden="true">
                  <path d={WHATSAPP_ICON_PATH} />
                </svg>
                <span>Konsultasi Gratis</span>
              </a>
            ) : (
              <button
                type="button"
                className={styles.btnPrimary}
                style={{ marginTop: 10 }}
                onClick={() => {
                  closeAllMenus();
                  setModalOpen(true);
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" style={{ flexShrink: 0 }} aria-hidden="true">
                  <path d={WHATSAPP_ICON_PATH} />
                </svg>
                <span>Konsultasi Gratis</span>
              </button>
            )}
          </nav>
        )}
      </header>

      {/* Quick Order / Consultation Modal */}
      {modalOpen && (
        <div
          ref={orderModalRef}
          tabIndex={-1}
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ulemika-order-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className={styles.modalCard}>
            <button
              type="button"
              className={styles.modalClose}
              aria-label="Tutup modal pemesanan"
              onClick={() => setModalOpen(false)}
            >
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
            <p className={styles.eyebrow}>
              <span className={styles.eyebrowDot} /> Konsultasi &amp; Pemesanan
            </p>
            <h2 id="ulemika-order-modal-title" style={{ fontSize: "2rem", margin: "0 0 8px" }}>
              Pesan Undangan Digitalmu
            </h2>
            <p style={{ fontSize: "0.95rem", color: "#555c69", margin: "0 0 22px" }}>
              Isi detail acaramu di bawah, lalu kirim langsung ke tim Ulemika untuk disiapkan hingga siap dibagikan.
            </p>
            <UlemikaOrderForm content={content} />
          </div>
        </div>
      )}
    </>
  );
}

export function LandingCta({
  content,
  title,
  subtitle,
  message = "Halo Ulemika, saya ingin membuat undangan digital.",
  chips,
}: {
  content: LandingContent;
  title?: string;
  subtitle?: string;
  message?: string;
  chips?: [string, string, string];
}) {
  const { whatsapp, waHref, waTarget, waRel, trackWa } = useWhatsapp(content);
  const shownChips =
    chips ??
    ([
      "Dibantu sampai jadi",
      "Revisi sesuai paket",
      whatsapp ? "Support WhatsApp" : "Konsultasi via form",
    ] as [string, string, string]);
  return (
    <section className={styles.preFooterWrap}>
      <div className={styles.preFooterStage}>
        <div className={styles.container}>
          <div className={styles.preFooterCard}>
            <div>
              <h2 className={styles.preFooterDisplay}>{title ?? content.cta.title}</h2>
              <p className={styles.preFooterSub}>{subtitle ?? content.cta.subtitle}</p>
              <a
                href={waHref(message)}
                target={waTarget}
                rel={waRel}
                onClick={(e) => trackWa("cta-banner", e, message)}
                className={styles.btnSecondary}
              >
                {whatsapp ? "Pesan via WhatsApp" : "Mulai Konsultasi"} →
              </a>
            </div>
            <div className={styles.preFooterArt} aria-hidden="true">
              <svg
                className={styles.preFooterSvg}
                viewBox="0 0 420 280"
                fill="none"
                stroke="rgba(255, 255, 255, 0.45)"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {/* Outer architectural wedding arch */}
                <path d="M56 268 V124 C56 54 126 16 210 16 C294 16 364 54 364 124 V268" strokeDasharray="4 4" opacity="0.55" />
                <path d="M84 268 V132 C84 74 140 38 210 38 C280 38 336 74 336 132 V268" />
                {/* Perspective grid floor lines */}
                <path d="M24 268 H396 M68 242 H352 M124 268 L158 218 M296 268 L262 218" opacity="0.4" />
                {/* Central smartphone invitation frame */}
                <rect x="148" y="64" width="124" height="196" rx="18" fill="rgba(255, 255, 255, 0.08)" stroke="rgba(255, 255, 255, 0.85)" strokeWidth="1.6" />
                <line x1="194" y1="78" x2="226" y2="78" stroke="rgba(255, 255, 255, 0.7)" />
                {/* Inner arch & couple rings */}
                <path d="M168 232 V136 C168 112 187 96 210 96 C233 96 252 112 252 136 V232" stroke="rgba(255, 255, 255, 0.65)" />
                <circle cx="201" cy="152" r="14" stroke="rgba(255, 255, 255, 0.9)" />
                <circle cx="219" cy="152" r="14" stroke="rgba(255, 255, 255, 0.9)" />
                <line x1="184" y1="186" x2="236" y2="186" opacity="0.7" />
                <line x1="192" y1="198" x2="228" y2="198" opacity="0.5" />
                <rect x="184" y="210" width="52" height="12" rx="6" fill="rgba(255, 255, 255, 0.2)" stroke="rgba(255, 255, 255, 0.75)" />
                {/* Botanical & sparkle accents */}
                <path d="M62 188 C42 178 36 162 40 144 C56 150 64 166 62 188 Z" opacity="0.6" />
                <path d="M358 176 C378 166 384 150 380 132 C364 138 356 154 358 176 Z" opacity="0.6" />
                <path d="M320 48 L323 56 L331 59 L323 62 L320 70 L317 62 L309 59 L317 56 Z" fill="rgba(255, 255, 255, 0.75)" stroke="none" />
                <path d="M102 68 L104 74 L110 76 L104 78 L102 84 L100 78 L94 76 L100 74 Z" fill="rgba(255, 255, 255, 0.65)" stroke="none" />
              </svg>
              <span className={styles.preFooterPill}>✓ {shownChips[0]}</span>
              <span className={styles.preFooterPill}>★ {shownChips[1]}</span>
              <span className={styles.preFooterPill}>💬 {shownChips[2]}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export interface LandingFaqSectionProps {
  id?: string;
  surface?: "beige" | "white";
  eyebrow: string;
  title: string;
  subtitle: string;
  contactTitle?: string;
  contactSubtitle?: string;
  contactHref?: string;
  contactLabel?: string;
  contactExternal?: boolean;
  contactIcon?: string;
  whatsapp?: string;
  whatsappMessage?: string;
  faqs: LandingFaq[];
  tabLabels?: [string, string, string];
  showTabs?: boolean;
  includeSchema?: boolean;
}

export function LandingFaqContent({
  eyebrow,
  title,
  subtitle,
  contactTitle = "Masih ada pertanyaan?",
  contactSubtitle = "Tim kami siap membantu memilih tema dan menjelaskan alur pembuatannya.",
  contactHref,
  contactLabel,
  contactExternal,
  contactIcon,
  whatsapp,
  whatsappMessage = "Halo Ulemika, saya ingin bertanya tentang undangan digital.",
  faqs,
  tabLabels = ["Semua", "Pembuatan", "Fitur & Revisi"],
  showTabs = false,
}: Omit<LandingFaqSectionProps, "id" | "surface" | "includeSchema">) {
  const [faqTab, setFaqTab] = useState<"all" | "first" | "second">("all");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const resolvedHref =
    contactHref ??
    (whatsapp
      ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(whatsappMessage)}`
      : "/contact-us");
  const resolvedExternal = contactExternal ?? Boolean(whatsapp);
  const resolvedIcon = contactIcon ?? (whatsapp ? "/icons/whatsapp.svg" : undefined);
  const resolvedLabel = contactLabel ?? (whatsapp ? "Chat WhatsApp" : "Hubungi Kami →");

  const visibleFaqs = filterVisibleFaqs(faqs);
  const filteredFaqs = showTabs
    ? visibleFaqs.filter((faq) => {
        if (faqTab === "all") return true;
        return faq.category === (faqTab === "first" ? tabLabels[1] : tabLabels[2]);
      })
    : visibleFaqs;

  const tabs: Array<{ key: "all" | "first" | "second"; label: string }> = [
    { key: "all", label: tabLabels[0] },
    { key: "first", label: tabLabels[1] },
    { key: "second", label: tabLabels[2] },
  ];

  const contactBtnContent = (
    <>
      {resolvedIcon && <Image src={resolvedIcon} alt="" width={20} height={20} />}
      <span>{resolvedLabel}</span>
    </>
  );

  return (
    <div className={`${styles.container} ${styles.faqLayout}`}>
      <div className={styles.faqIntro}>
        <p className={styles.eyebrow}>
          <span className={styles.eyebrowDot} /> {eyebrow}
        </p>
        <h2 className={styles.sectionTitle}>{title}</h2>
        <p className={styles.sectionSub} style={{ marginBottom: 0 }}>
          {subtitle}
        </p>

        <div className={styles.faqContactCard}>
          <h3>{contactTitle}</h3>
          <p>{contactSubtitle}</p>
          {resolvedExternal ? (
            <a
              href={resolvedHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackWebsiteInquiry({
                  eventType: "whatsapp_click",
                  targetKey: "faq-cta",
                })
              }
              className={styles.btnSecondary}
            >
              {contactBtnContent}
            </a>
          ) : (
            <Link href={resolvedHref} className={styles.btnSecondary}>
              {contactBtnContent}
            </Link>
          )}
        </div>
      </div>

      <div>
        {showTabs && (
          <div className={styles.faqTabsTrack} role="group" aria-label={`Kategori ${eyebrow}`}>
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                aria-pressed={faqTab === tab.key}
                className={`${styles.faqTab} ${faqTab === tab.key ? styles.faqTabActive : ""}`}
                onClick={() => {
                  setFaqTab(tab.key);
                  setOpenFaq(0);
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        <div className={styles.faqList}>
          {filteredFaqs.map((faq, i) => {
            const open = openFaq === i;
            return (
              <div
                key={faq.question}
                className={`${styles.faqItem} ${open ? styles.faqItemOpen : ""}`}
              >
                <button
                  type="button"
                  className={styles.faqBtn}
                  aria-expanded={open}
                  onClick={() => setOpenFaq(open ? null : i)}
                >
                  <span>{faq.question}</span>
                  <span className={styles.faqPlus} aria-hidden="true">
                    <svg
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    >
                      <path d="M8 3.5v9M3.5 8h9" />
                    </svg>
                  </span>
                </button>
                {/* Selalu render jawaban di HTML SSR awal agar terbaca mesin & AI Overview */}
                <p className={styles.faqAnswer} hidden={!open}>
                  {faq.answer}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function LandingFaqSection({
  id = "faq",
  surface = "beige",
  includeSchema = true,
  ...props
}: LandingFaqSectionProps) {
  const visibleFaqs = filterVisibleFaqs(props.faqs);
  if (visibleFaqs.length === 0) return null;

  const faqSchema = includeSchema ? buildFaqSchema(visibleFaqs) : null;

  return (
    <section
      id={id}
      className={
        surface === "white" ? `${styles.section} ${styles.sectionWhite}` : styles.section
      }
    >
      <LandingFaqContent {...props} faqs={visibleFaqs} />
      {faqSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(faqSchema),
          }}
        />
      )}
    </section>
  );
}

const WHATSAPP_ICON_PATH =
  "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413";

/**
 * Floating WhatsApp di pojok kanan bawah semua halaman publik dan halaman
 * demo — TIDAK di halaman undangan live pelanggan. Pil "Gratis
 * Konsultasi!" langsung muncul sejak halaman dibuka, tanpa menunggu aksi
 * user, dan ditekan langsung mengarahkan ke WhatsApp (BUKAN membuka
 * panel). Panel chat WhatsApp di atasnya baru muncul terbuka setelah user
 * beraksi (scroll/klik/sentuh/keyboard). Tombol kirim di panel juga
 * langsung mengarahkan ke WhatsApp dengan pesan yang sudah terisi. Nomor
 * diambil dari konten CMS (default nomor resmi Ulemika) atau env lewat
 * useWhatsapp. Tombol chat di kartu tema juga memunculkan panel ini.
 */
const WA_GREETING =
  "Halo! Selamat datang di Ulemika. Chat kami untuk konsultasi tema dan paket undanganmu.";

/**
 * Bubble teks sambutan panel chat: diketik huruf demi huruf setiap panel
 * muncul (komponen ini baru terpasang saat panel terbuka, jadi animasi
 * terputar ulang tiap dibuka), diawali indikator mengetik sebentar dan
 * jeda alami setelah tanda baca, supaya panel terasa benar-benar
 * interaktif dan aktif seperti chat sungguhan. User yang memilih
 * reduced-motion langsung melihat teks utuh tanpa animasi.
 */
function WaPanelGreeting() {
  const [typedCount, setTypedCount] = useState(() =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? WA_GREETING.length
      : 0,
  );

  useEffect(() => {
    if (typedCount >= WA_GREETING.length) return;
    let count = 0;
    let timer = 0;
    const tick = () => {
      count += 1;
      setTypedCount(count);
      if (count >= WA_GREETING.length) return;
      const ch = WA_GREETING[count - 1];
      const delay = ch === "." || ch === "!" ? 280 : ch === "," ? 160 : 24;
      timer = window.setTimeout(tick, delay);
    };
    timer = window.setTimeout(tick, 650);
    return () => window.clearTimeout(timer);
    // Hanya sekali saat bubble terpasang (panel dibuka).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <p className={styles.waPanelBubble} aria-label={WA_GREETING}>
      {typedCount === 0 ? (
        <span className={styles.waTypingDots} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      ) : (
        <span aria-hidden="true">
          {WA_GREETING.slice(0, typedCount)}
          {typedCount < WA_GREETING.length && (
            <span className={styles.waTypingCaret} />
          )}
        </span>
      )}
    </p>
  );
}

export function FloatingWhatsapp({
  content,
  lifted = false,
  iconOnly = false,
  disablePanel = false,
  columnAligned = false,
}: {
  content: LandingContent;
  /** Naikkan di atas pil demo agar tidak menimpa banner contoh. */
  lifted?: boolean;
  /** Tampilkan ikon WhatsApp saja tanpa label teks. */
  iconOnly?: boolean;
  /** Nonaktifkan panel chat di halaman demo agar tidak terbuka. */
  disablePanel?: boolean;
  /** Sejajarkan widget dengan tepi kanan kolom undangan 430px di desktop. */
  columnAligned?: boolean;
}) {
  const { whatsapp, waHref, trackWa } = useWhatsapp(content);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  // Pil "Gratis Konsultasi!" langsung tampil sejak halaman dibuka.
  // Panel chat muncul terbuka hanya setelah user beraksi
  // (scroll/klik/sentuh/keyboard), supaya tidak mengganggu flow awal
  // halaman maupun cover demo. Kemunculan otomatis itu hanya sekali
  // per sesi: penandanya disimpan di sessionStorage (lib/wa-panel),
  // jadi pindah halaman lewat navbar/footer atau membuka halaman
  // template/demo tidak memunculkannya lagi, walau komponen ini
  // terpasang ulang di halaman baru. Sekali ditutup user, panel hanya
  // dibuka lagi oleh tombol chat kartu tema.
  const [panelRevealed, setPanelRevealed] = useState(
    () => typeof window !== "undefined" && hasWhatsappPanelAutoShown(),
  );
  const panelId = useId();
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    captureUtmSource();
  }, []);

  useEffect(() => {
    if (!whatsapp || panelRevealed) return;
    if (disablePanel) return;
    // Sudah pernah muncul otomatis di sesi ini (halaman mana pun):
    // jangan pasang listener aksi pertama sama sekali.
    if (hasWhatsappPanelAutoShown()) return;
    const reveal = () => {
      // Tandai sebelum membuka, agar navigasi berikutnya dalam sesi
      // yang sama tidak memunculkan panel ini lagi secara otomatis.
      markWhatsappPanelAutoShown();
      setPanelRevealed(true);
      setOpen(true);
    };
    // Klik pada pil itu sendiri langsung ke WhatsApp; jangan ikut
    // memunculkan panel di belakang tab WhatsApp yang baru terbuka.
    const onPointerDown = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest?.("[data-wa-pill]")) return;
      reveal();
    };
    const onScroll = () => {
      if (window.scrollY > 80) reveal();
    };
    const opts: AddEventListenerOptions = { passive: true, once: true };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", reveal, opts);
    window.addEventListener("touchmove", reveal, opts);
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("keydown", reveal, { once: true });
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", reveal);
      window.removeEventListener("touchmove", reveal);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", reveal);
    };
  }, [whatsapp, panelRevealed, disablePanel]);

  // Tombol chat di kartu tema juga memunculkan panel ini (selain aksi
  // awal user): panel dibuka lagi walau sebelumnya sudah ditutup, pesan
  // konteks template diisikan, dan kotak tulis difokuskan.
  useEffect(() => {
    if (!whatsapp || disablePanel) return;
    const onOpenPanel = (e: Event) => {
      const detail = (e as CustomEvent<OpenWhatsappPanelDetail>).detail;
      if (detail?.message) setMessage(detail.message);
      // User sudah melihat panel lewat tombol kartu tema, jadi
      // kemunculan otomatis tidak perlu terjadi lagi di sesi ini.
      markWhatsappPanelAutoShown();
      setPanelRevealed(true);
      setOpen(true);
      window.setTimeout(() => {
        inputRef.current?.focus({ preventScroll: true });
      }, 60);
    };
    window.addEventListener(OPEN_WHATSAPP_PANEL_EVENT, onOpenPanel);
    return () => window.removeEventListener(OPEN_WHATSAPP_PANEL_EVENT, onOpenPanel);
  }, [whatsapp, disablePanel]);

  if (!whatsapp) return null;

  const send = () => {
    const rawText =
      message.trim() || "Halo Ulemika, saya mau konsultasi undangan digital.";
    const utm = captureUtmSource();
    trackWebsiteInquiry({
      eventType: "whatsapp_click",
      targetKey: "floating-panel",
      utmSource: utm,
    });
    const sourceLabel =
      typeof window !== "undefined" ? window.location.pathname : "";
    const meta = [
      sourceLabel ? `halaman ${sourceLabel}` : "",
      utm ? `utm:${utm}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const text = meta ? `${rawText} [${meta}]` : rawText;
    window.open(waHref(text), "_blank", "noopener,noreferrer");
  };

  return (
    <div
      className={`${styles.waFloatWrap}${lifted ? ` ${styles.waFloatLifted}` : ""}${iconOnly ? ` ${styles.waFloatIconOnly}` : ""}${columnAligned ? ` ${styles.waFloatColumn}` : ""}`}
      data-wa-float="true"
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      {!disablePanel && open && (
        <section id={panelId} className={styles.waPanel} aria-label="Chat WhatsApp Ulemika">
          <div className={styles.waPanelHeader}>
            <span className={styles.waPanelAvatar}>
              <BrandLogo variant="mark" height={26} alt="" />
              <i className={styles.waPanelOnline} aria-hidden="true" />
            </span>
            <span className={styles.waPanelTitle}>
              <strong>Ulemika</strong>
              <small>Online · konsultasi undangan digital</small>
            </span>
            <button
              type="button"
              className={styles.waPanelClose}
              aria-label="Tutup chat WhatsApp"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </div>
          <div className={styles.waPanelBody}>
            <span className={styles.waPanelDay}>HARI INI</span>
            <WaPanelGreeting />
          </div>
          <form
            className={styles.waPanelForm}
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <textarea
              ref={inputRef}
              className={styles.waPanelInput}
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tulis pesanmu..."
              aria-label="Tulis pesanmu"
            />
            <button type="submit" className={styles.waPanelSend}>
              Kirim pesan
            </button>
          </form>
        </section>
      )}
      <a
        data-wa-pill="true"
        className={styles.waFloat}
        href={waHref("Halo Ulemika, saya mau konsultasi undangan digital.")}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) =>
          trackWa(
            "floating-pill",
            e,
            "Halo Ulemika, saya mau konsultasi undangan digital."
          )
        }
        aria-label="Gratis konsultasi, langsung chat WhatsApp Ulemika"
      >
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d={WHATSAPP_ICON_PATH} />
        </svg>
        {!iconOnly && "Gratis Konsultasi!"}
      </a>
    </div>
  );
}

export function LandingFooter({ content }: { content: LandingContent }) {
  const { whatsapp, waHref, waTarget, waRel } = useWhatsapp(content);
  const [subInput, setSubInput] = useState("");
  const [subStatus, setSubStatus] = useState<"idle" | "sending" | "saved" | "failed">("idle");
  const [subMessage, setSubMessage] = useState("");

  return (
    <>
      <footer id="kontak" className={styles.footer}>
        <div className={styles.container}>
          <div className={styles.footerTop}>
            <div className={styles.footerBrandPanel}>
              <Link href="/" className={styles.logo} style={{ color: "#ffffff" }} aria-label="Ulemika">
                <BrandLogo variant="mark" tone="putih" height={34} alt="" />
                <span className={styles.logoWordmark} style={{ color: "#ffffff" }}>ulemika</span>
              </Link>
              <h2 className={styles.footerNewsletterTitle}>Dapatkan inspirasi tema &amp; promo</h2>
              <form
                className={styles.footerNewsletterForm}
                onSubmit={async (e) => {
                  e.preventDefault();
                  const email = subInput.trim();
                  if (!email || subStatus === "sending") return;
                  setSubStatus("sending");
                  const result = await submitLead({
                    kind: "newsletter",
                    source: "footer",
                    email,
                  });
                  if (result.ok) {
                    setSubStatus("saved");
                    setSubMessage("Terima kasih! Email kamu sudah tersimpan.");
                    setSubInput("");
                  } else {
                    setSubStatus("failed");
                    setSubMessage(result.message);
                  }
                }}
              >
                <input
                  type="email"
                  aria-label="Alamat email"
                  placeholder="Masukkan alamat email kamu"
                  value={subInput}
                  onChange={(e) => setSubInput(e.target.value)}
                />
                <button type="submit" className={styles.btnSmall} style={{ padding: "8px 18px" }} disabled={subStatus === "sending"}>
                  {subStatus === "sending" ? "Menyimpan…" : "Langganan"}
                </button>
              </form>
              {(subStatus === "saved" || subStatus === "failed") && (
                <p
                  style={{ margin: 0, fontSize: "0.82rem", color: subStatus === "saved" ? "#daffe3" : "#ffd9d9" }}
                  role={subStatus === "saved" ? "status" : "alert"}
                >
                  {subMessage}
                </p>
              )}
              <div className={styles.footerSpecialLinks}>
                <Link href="/katalog" className={styles.footerSpecialLink}>Katalog Tema ↗</Link>
                <Link href="/blog" className={styles.footerSpecialLink}>Blog &amp; Artikel ↗</Link>
                <Link href="/vendor" className={styles.footerSpecialLink}>Kemitraan Vendor ↗</Link>
              </div>
              <div className={styles.footerSocials}>
                {whatsapp && (
                  <a href={waHref()} target="_blank" rel="noopener noreferrer" className={styles.footerSocialTile} aria-label="WhatsApp Ulemika" title="WhatsApp Ulemika">
                    <Image src="/icons/whatsapp.svg" alt="" width={24} height={24} />
                  </a>
                )}
                {content.contact.instagram && (
                  <a href={content.contact.instagram} target="_blank" rel="noopener noreferrer" className={styles.footerSocialTile} aria-label="Instagram Ulemika" title="Instagram @ulemika.id">
                    <Image src="/icons/instagram-color.svg" alt="" width={24} height={24} />
                  </a>
                )}
                {content.contact.tiktok && (
                  <a href={content.contact.tiktok} target="_blank" rel="noopener noreferrer" className={styles.footerSocialTile} aria-label="TikTok Ulemika" title="TikTok @ulemika.id">
                    <Image src="/icons/tiktok.svg" alt="" width={24} height={24} />
                  </a>
                )}
                {content.contact.email && (
                  <a href={`mailto:${content.contact.email}`} className={styles.footerSocialTile} aria-label="Email Ulemika">
                    <Icon path="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6" />
                  </a>
                )}
              </div>
            </div>

            <div className={styles.footerMatrix}>
              <nav className={styles.footerCol} aria-label="Fitur Inti">
                <h3>Fitur Inti</h3>
                <Link href="/#fitur">RSVP &amp; Ucapan</Link>
                <Link href="/#fitur">Amplop &amp; QRIS</Link>
                <Link href="/#fitur">Galeri &amp; Musik</Link>
                <Link href="/#fitur">Peta &amp; Kalender</Link>
                <Link href="/#fitur">Nama Tamu Personal</Link>
              </nav>
              <nav className={styles.footerCol} aria-label="Katalog Tema">
                <h3>Katalog Tema</h3>
                <Link href="/katalog">Semua Tema ({content.templates.length})</Link>
                <Link href="/katalog?kategori=Minimalis">Minimalis</Link>
                <Link href="/katalog?kategori=Adat">Adat Nusantara</Link>
                <Link href="/katalog?kategori=Mewah">Mewah</Link>
                <Link href="/katalog?kategori=Sinematik+Video">Sinematik Video</Link>
              </nav>
              <nav className={styles.footerCol} aria-label="Solusi dan Vendor">
                <h3>Solusi &amp; Vendor</h3>
                <Link href="/#cara-pesan">Cara Pemesanan</Link>
                <Link href="/katalog?harga=tanpa-foto">Tema Tanpa Foto</Link>
                <Link href="/vendor">Kemitraan Vendor</Link>
                <Link href="/vendor#harga">Pricelist Kredit Vendor</Link>
                {publicSignupEnabled() ? (
                  <Link href="/login?intent=starter">Daftar Vendor</Link>
                ) : (
                  <Link href="/login">Masuk Akun Vendor</Link>
                )}
              </nav>
              <nav className={styles.footerCol} aria-label="Perusahaan dan Bantuan">
                <h3>Perusahaan</h3>
                <Link href="/about-us">Tentang Kami</Link>
                <Link href="/blog">Blog &amp; Artikel</Link>
                <Link href="/#faq">FAQ</Link>
                <Link href="/contact-us">Hubungi Kami</Link>
                {whatsapp ? (
                  <a
                    href={waHref(
                      "Halo Ulemika, saya ingin konsultasi gratis mengenai undangan pernikahan digital."
                    )}
                    target={waTarget}
                    rel={waRel}
                  >
                    Konsultasi Gratis
                  </a>
                ) : (
                  <Link href="/contact-us">Konsultasi Gratis</Link>
                )}
              </nav>
            </div>
          </div>

          <div className={styles.footerUtility}>
            <div className={styles.footerAddresses}>
              {[content.contact.address, content.contact.hours].filter(Boolean).join(" • ")}
            </div>
            <div className={styles.footerBadges}>
              <span className={styles.footerBadge}>SSL Secured</span>
              <span className={styles.footerBadge}>Amplop QRIS</span>
              <span className={styles.footerBadge}>Mobile First</span>
              <span className={styles.footerBadge}>Aktif Selamanya</span>
            </div>
          </div>

          <div className={styles.footerBottom}>
            <p style={{ margin: 0 }}>© {new Date().getFullYear()} Ulemika. Seluruh hak cipta dilindungi.</p>
            <div className={styles.footerLegal}>
              <Link href="/about-us">Tentang</Link>
              <Link href="/contact-us">Kontak</Link>
              <a href="#">Ke Atas ↑</a>
            </div>
          </div>
        </div>

        <div className={styles.footerGiant} aria-hidden="true">
          <svg viewBox="0 0 1200 215" preserveAspectRatio="xMidYMax meet" focusable="false">
            <defs>
              <linearGradient id="ulemika-giant-glow" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#80aafd" />
                <stop offset="50%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#fcffc4" />
              </linearGradient>
            </defs>
            <text
              x="600"
              y="220"
              textAnchor="middle"
              textLength="1120"
              lengthAdjust="spacingAndGlyphs"
              className={styles.footerGiantBase}
            >
              Ulemika
            </text>
            <text
              x="600"
              y="220"
              textAnchor="middle"
              textLength="1120"
              lengthAdjust="spacingAndGlyphs"
              stroke="url(#ulemika-giant-glow)"
              className={styles.footerGiantHighlight}
            >
              Ulemika
            </text>
          </svg>
        </div>
      </footer>

      <FloatingWhatsapp content={content} />
    </>
  );
}
