"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { adminFetch } from "@/lib/admin-client";
import { LEAD_OUTCOMES, LEAD_STATUSES } from "@/lib/lead-validation";
import { useToast } from "../../Toast";

type Lead = {
  id: string;
  kind: "order" | "partner" | "newsletter";
  status: string;
  name: string;
  whatsapp: string;
  source: string;
  payload: Record<string, string>;
  created_at: string;
  converted_account_id?: string | null;
  converted_at?: string | null;
};

const PAYLOAD_ORDER = [
  "couple", "eventDate", "themeCategory", "templateName", "packageName",
  "businessName", "businessType", "city", "partnerPath", "monthlyClients", "email", "pagePath", "note",
] as const;

const PAYLOAD_LABELS: Record<string, string> = {
  couple: "Nama mempelai",
  eventDate: "Tanggal acara",
  packageName: "Paket (data lama)",
  templateName: "Template",
  themeCategory: "Pilihan tema undangan",
  businessName: "Nama usaha",
  businessType: "Jenis usaha",
  city: "Kota",
  partnerPath: "Jalur kemitraan",
  monthlyClients: "Klien per bulan",
  email: "Email",
  pagePath: "Halaman asal",
  note: "Catatan",
};

/* Funnel sederhana: Baru → Dihubungi → hasil akhir
   (Jadi vendor / Referal / Won / Lost). */
const STAGES = [
  { key: "baru", label: "Baru" },
  { key: "dihubungi", label: "Dihubungi" },
  { key: "vendor", label: "Jadi vendor" },
  { key: "referal", label: "Referal" },
  { key: "won", label: "Won" },
  { key: "lost", label: "Lost" },
] as const;

const OUTCOMES = STAGES.slice(2);

/* Jenis ditentukan form asal kiriman, bukan tebakan dari isi:
   form pesanan (CTA homepage, /about-us, /contact-us) = order,
   form kemitraan /vendor = partner, newsletter footer = newsletter.
   Tombol WhatsApp langsung (floating, katalog, /kontak, dll) tidak
   membuat lead; kliknya hanya tercatat di Inquiry Website. */
const KIND_LABELS: Record<Lead["kind"], string> = {
  order: "Pesanan undangan",
  partner: "Kemitraan vendor",
  newsletter: "Newsletter",
};

const SOURCE_LABELS: Record<string, string> = {
  "landing-cta": "Form CTA homepage",
  landing: "Form pesanan landing",
  "about-us": "Form pesanan /about-us",
  "contact-us": "Form pesanan /contact-us",
  vendor: "Form kemitraan /vendor",
  footer: "Newsletter footer",
};

function kindLabel(lead: Lead): string {
  return KIND_LABELS[lead.kind] ?? `Jenis tidak dikenal (${lead.kind})`;
}
function outcomesFor(lead: Lead) {
  return OUTCOMES.filter((o) => (LEAD_OUTCOMES[lead.kind] ?? []).includes(o.key));
}
function statusesFor(lead: Lead): readonly string[] {
  return ["baru", "dihubungi", ...(LEAD_OUTCOMES[lead.kind] ?? [])];
}
function leadTitle(lead: Lead): string {
  return lead.name || lead.payload.email || "Tanpa nama";
}

const STATUS_LABELS: Record<string, string> = {
  baru: "Baru",
  dihubungi: "Dihubungi",
  vendor: "Jadi vendor",
  referal: "Referal",
  won: "Won",
  lost: "Lost",
};

function stageKey(lead: Lead): string {
  // Status lama dipetakan ke hasil baru sampai SQL migrasi dijalankan.
  const mapped =
    lead.status === "selesai" ? "won" : lead.status === "arsip" ? "lost" : lead.status;
  if (!(LEAD_STATUSES as readonly string[]).includes(mapped)) return "baru";
  // Hasil akhir hanya sesuai jenis: pesanan Won/Lost, kemitraan
  // Jadi vendor/Referal/Lost. Status hasil yang tidak cocok jenisnya
  // (mis. kemitraan lama "selesai" -> Won) kembali ke Dihubungi agar
  // tombol hasil yang benar muncul dan bisa dipilih ulang.
  if (mapped !== "baru" && mapped !== "dihubungi" && !statusesFor(lead).includes(mapped)) {
    return "dihubungi";
  }
  return mapped;
}

function ageLabel(iso: string, now: number): string {
  const ms = now - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "";
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 1) return "baru saja";
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  return `${days} hari lalu`;
}

function formatEventDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "UTC", day: "numeric", month: "short", year: "numeric",
  }).format(date);
}

function payloadValue(key: string, value: string): string {
  return key === "eventDate" ? formatEventDate(value) : value;
}

function formatCreatedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  }).format(date) + " WIB";
}

/* Data teratas card berlabel ringkas agar maksud tiap data langsung jelas.
   Detail lengkapnya hanya di modal. */
function topRows(lead: Lead, now: number): [string, string][] {
  const p = lead.payload;
  const rows: [string, string][] = [
    ["Jenis", kindLabel(lead)],
    ["Masuk", ageLabel(lead.created_at, now)],
  ];
  if (lead.kind === "newsletter") {
    if (p.email) rows.push(["Email", p.email]);
  } else if (lead.kind === "partner") {
    if (p.businessName) rows.push(["Usaha", p.businessName]);
    if (p.city) rows.push(["Kota", p.city]);
    if (p.monthlyClients) rows.push(["Klien/bulan", p.monthlyClients]);
  } else {
    if (p.eventDate) rows.push(["Tanggal acara", formatEventDate(p.eventDate)]);
    if (p.themeCategory) rows.push(["Tema undangan", p.themeCategory]);
    else if (p.packageName) rows.push(["Paket lama", p.packageName.replace(/^Paket\s+/i, "")]);
    if (p.templateName) rows.push(["Template", p.templateName]);
  }
  return rows;
}

function detailRows(lead: Lead): [string, string][] {
  const rows: [string, string][] = [
    ["Jenis", kindLabel(lead)],
    ["Tahap funnel", STATUS_LABELS[stageKey(lead)] ?? lead.status],
    ...(lead.whatsapp ? [["WhatsApp", `+${lead.whatsapp}`] as [string, string]] : []),
    ["Sumber", SOURCE_LABELS[lead.source] ?? lead.source ?? "-"],
    ["Masuk", formatCreatedAt(lead.created_at)],
  ];
  for (const key of PAYLOAD_ORDER) {
    if (lead.payload[key]) rows.push([PAYLOAD_LABELS[key] ?? key, payloadValue(key, lead.payload[key])]);
  }
  for (const [key, value] of Object.entries(lead.payload)) {
    if (!(PAYLOAD_ORDER as readonly string[]).includes(key) && value) rows.push([PAYLOAD_LABELS[key] ?? key, value]);
  }
  return rows;
}

export default function AdminLeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<"all" | Lead["kind"]>("all");
  const [readOnly, setReadOnly] = useState(false);
  const [truncated, setTruncated] = useState(false);
  const [now] = useState(() => Date.now());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const detailTriggerRef = useRef<HTMLButtonElement | null>(null);
  const { showToast, confirmDialog } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminFetch<{ leads: Lead[]; readOnly?: boolean; truncated?: boolean }>("/api/admin/leads");
      setLeads(data.leads);
      setReadOnly(Boolean(data.readOnly));
      setTruncated(Boolean(data.truncated));
    } catch (e) {
      { const m = e instanceof Error ? e.message : "Gagal memuat kiriman masuk"; setError(m); showToast("error", m); }
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { void load(); }, [load]);

  const selected = leads.find((lead) => lead.id === selectedId) ?? null;

  const closeDetail = useCallback(() => {
    setSelectedId(null);
    detailTriggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!selected) return;
    modalRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeDetail(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selected, closeDetail]);

  const kindLeads = useMemo(
    () => leads.filter((lead) => kindFilter === "all" || lead.kind === kindFilter),
    [leads, kindFilter]
  );
  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const lead of kindLeads) counts[stageKey(lead)] = (counts[stageKey(lead)] ?? 0) + 1;
    return counts;
  }, [kindLeads]);

  /* Board side to side: satu kolom per kategori funnel.
     Di kolom Baru/Dihubungi yang paling lama menunggu di atas;
     di kolom hasil akhir yang terbaru di atas. */
  const columns = useMemo(
    () =>
      STAGES.map((stage) => ({
        ...stage,
        leads: kindLeads
          .filter((lead) => stageKey(lead) === stage.key)
          .slice()
          .sort((a, b) =>
            stage.key === "baru" || stage.key === "dihubungi"
              ? new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
              : new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          ),
      })),
    [kindLeads]
  );

  const newCount = leads.filter((lead) => lead.status === "baru").length;

  async function setStatus(lead: Lead, status: string) {
    setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, status } : l)));
    try {
      await adminFetch("/api/admin/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: lead.id, status }),
      });
      showToast("success", `${leadTitle(lead)} dipindah ke tahap ${STATUS_LABELS[status] ?? status}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memperbarui status");
      void load();
    }
  }

  async function remove(lead: Lead) {
    if (!(await confirmDialog(`Hapus kiriman dari ${leadTitle(lead)}?`, { confirmLabel: "Hapus", danger: true }))) return;
    setSelectedId(null);
    setLeads((prev) => prev.filter((l) => l.id !== lead.id));
    try {
      await adminFetch("/api/admin/leads", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: lead.id }),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menghapus kiriman");
      void load();
    }
  }

  function waLink(lead: Lead): string {
    const text = lead.kind === "partner"
      ? `Halo ${lead.name}, terima kasih sudah mengajukan kemitraan vendor Ulemika. Kami tindak lanjuti di sini ya.`
      : `Halo ${lead.name}, terima kasih sudah mengisi form pesanan undangan Ulemika. Kami bantu lanjutkan di sini ya.`;
    return `https://wa.me/${lead.whatsapp}?text=${encodeURIComponent(text)}`;
  }

  return (
    <div className="admin-leads-page">
      <div className="admin-page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="admin-h1">Kiriman Masuk</h1>
          <p className="admin-p">
            {newCount > 0 ? `${newCount} lead baru belum dihubungi.` : "Tidak ada lead baru yang menunggu."}
            {readOnly ? " Mode baca-saja." : ""}{truncated ? " Menampilkan 500 kiriman terbaru; kiriman lama tidak ikut terhitung di board." : ""}
          </p>
        </div>
        <button type="button" className="admin-btn admin-btn-ghost" onClick={() => void load()}>
          Muat Ulang
        </button>
      </div>

      <div className="admin-lead-bar">
        <p className="admin-lead-board-hint">Geser menyamping untuk melihat semua tahap funnel.</p>
        <select
          className="admin-input admin-lead-kind"
          aria-label="Jenis kiriman"
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value as typeof kindFilter)}
        >
          <option value="all">Semua jenis</option>
          <option value="order">Pesanan undangan</option>
          <option value="partner">Kemitraan vendor</option>
          <option value="newsletter">Newsletter</option>
        </select>
      </div>

      {error && (
        <div className="admin-card" style={{ padding: "1rem 1.25rem", color: "#b91c1c" }} role="alert">
          {error}
        </div>
      )}
      {loading ? (
        <p className="admin-p">Memuat kiriman…</p>
      ) : (
        <div className="admin-lead-board" aria-label="Board funnel lead">
          {columns.map((column) => (
            <section
              key={column.key}
              className={`admin-lead-column stage-${column.key}`}
              aria-label={`Tahap ${column.label}, ${column.leads.length} lead`}
            >
              <header className="admin-lead-column-head">
                <h2>{column.label}</h2>
                <strong>{stageCounts[column.key] ?? 0}</strong>
              </header>
              <div className="admin-lead-column-body">
                {column.leads.length === 0 ? (
                  <p className="admin-lead-column-empty">Kosong</p>
                ) : (
                  column.leads.map((lead) => {
                    const stage = stageKey(lead);
                    const isOutcome = outcomesFor(lead).some((o) => o.key === stage);
                    const waiting = stage === "baru" && now - new Date(lead.created_at).getTime() > 86_400_000;
                    const facts = topRows(lead, now);
                    return (
                      <article key={lead.id} className="admin-card admin-lead-card">
                        <div className="admin-lead-main">
                          <div className="admin-lead-card-head">
                            <h3>{leadTitle(lead)}</h3>
                            <button
                              type="button"
                              className="admin-lead-detail-btn"
                              aria-label={`Lihat detail ${leadTitle(lead)}`}
                              aria-haspopup="dialog"
                              onClick={(e) => { detailTriggerRef.current = e.currentTarget; setSelectedId(lead.id); }}
                            >
                              Detail
                            </button>
                          </div>
                          {waiting && <p className="admin-lead-waiting">Belum dihubungi &gt; 1 hari</p>}
                          <dl className="admin-lead-facts">
                            {facts.map(([label, value]) => (
                              <div key={label}>
                                <dt>{label}</dt>
                                <dd>{value}</dd>
                              </div>
                            ))}
                          </dl>
                        </div>
                        {!readOnly && stage === "baru" && (
                          <div className="admin-lead-quick">
                            {lead.whatsapp && (
                              <a className="admin-btn admin-btn-primary" href={waLink(lead)} target="_blank" rel="noopener noreferrer">
                                Chat WhatsApp
                              </a>
                            )}
                            <button type="button" className="admin-btn admin-btn-ghost" onClick={() => void setStatus(lead, "dihubungi")}>
                              Sudah dihubungi
                            </button>
                          </div>
                        )}
                        {!readOnly && stage === "dihubungi" && (
                          <div className="admin-lead-outcomes" aria-label={`Hasil akhir ${leadTitle(lead)}`}>
                            {outcomesFor(lead).map((outcome) => (
                              <button
                                key={outcome.key}
                                type="button"
                                className={`admin-btn admin-btn-ghost${outcome.key === "lost" ? " is-lost" : ""}`}
                                onClick={() => void setStatus(lead, outcome.key)}
                              >
                                {outcome.label}
                              </button>
                            ))}
                          </div>
                        )}
                        {!readOnly && isOutcome && lead.whatsapp && (
                          <div className="admin-lead-action">
                            <a className="admin-btn admin-btn-ghost" href={waLink(lead)} target="_blank" rel="noopener noreferrer">
                              Chat WhatsApp
                            </a>
                          </div>
                        )}
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          ))}
        </div>
      )}
      {selected && (
        <div className="admin-modal-overlay admin-lead-modal-overlay" onClick={closeDetail}>
          <div
            ref={modalRef}
            tabIndex={-1}
            className="admin-modal admin-lead-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-lead-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-lead-modal-head">
              <div>
                <h2 id="admin-lead-modal-title">{leadTitle(selected)}</h2>
                <p>{kindLabel(selected)} · {ageLabel(selected.created_at, now)}</p>
              </div>
              <button type="button" className="admin-lead-modal-close" aria-label="Tutup detail" onClick={closeDetail}>×</button>
            </div>
            <dl className="admin-lead-modal-details">
              {detailRows(selected).map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            {!readOnly && (
              <div className="admin-lead-modal-actions">
                {selected.whatsapp ? (
                  <a className="admin-btn admin-btn-primary" href={waLink(selected)} target="_blank" rel="noopener noreferrer">
                    {stageKey(selected) === "dihubungi" ? "Follow-up WhatsApp" : "Chat WhatsApp"}
                  </a>
                ) : selected.payload.email ? (
                  <a className="admin-btn admin-btn-primary" href={`mailto:${selected.payload.email}`}>
                    Kirim Email
                  </a>
                ) : null}
                {stageKey(selected) === "baru" && (
                  <button type="button" className="admin-btn admin-btn-ghost" onClick={() => void setStatus(selected, "dihubungi")}>
                    Sudah dihubungi
                  </button>
                )}
                {outcomesFor(selected).some((o) => o.key === stageKey(selected)) && (
                  <button type="button" className="admin-btn admin-btn-ghost" onClick={() => void setStatus(selected, "dihubungi")}>
                    Kembalikan ke Dihubungi
                  </button>
                )}
                <label className="admin-lead-modal-stage">
                  <span>Pindah tahap</span>
                  <select
                    className="admin-input"
                    aria-label={`Pindah tahap ${leadTitle(selected)}`}
                    value={stageKey(selected)}
                    onChange={(e) => void setStatus(selected, e.target.value)}
                  >
                    {statusesFor(selected).map((status) => (
                      <option key={status} value={status}>{STATUS_LABELS[status]}</option>
                    ))}
                  </select>
                </label>
                <button type="button" className="admin-btn admin-btn-ghost is-danger" onClick={() => void remove(selected)}>
                  Hapus
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
