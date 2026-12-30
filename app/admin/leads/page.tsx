"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { adminFetch } from "@/lib/admin-client";
import { LEAD_STATUSES } from "@/lib/lead-validation";
import { useToast } from "../../Toast";

type Lead = {
  id: string;
  kind: "order" | "partner";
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
  "couple", "eventDate", "packageName", "templateName", "themeCategory",
  "businessName", "businessType", "city", "partnerPath", "monthlyClients", "note",
] as const;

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
  if (lead.status === "selesai") return "won";
  if (lead.status === "arsip") return "lost";
  return lead.status;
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

export default function AdminLeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<"all" | "order" | "partner">("all");
  const [readOnly, setReadOnly] = useState(false);
  const [now] = useState(() => Date.now());
  const { showToast, confirmDialog } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminFetch<{ leads: Lead[]; readOnly?: boolean }>("/api/admin/leads");
      setLeads(data.leads);
      setReadOnly(Boolean(data.readOnly));
    } catch (e) {
      { const m = e instanceof Error ? e.message : "Gagal memuat kiriman masuk"; setError(m); showToast("error", m); }
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { void load(); }, [load]);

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
      showToast("success", `${lead.name} dipindah ke tahap ${STATUS_LABELS[status] ?? status}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memperbarui status");
      void load();
    }
  }

  async function remove(lead: Lead) {
    if (!(await confirmDialog(`Hapus kiriman dari ${lead.name}?`, { confirmLabel: "Hapus", danger: true }))) return;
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
            {readOnly ? " Mode baca-saja." : ""}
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
                    const isOutcome = OUTCOMES.some((o) => o.key === stage);
                    const waiting = stage === "baru" && now - new Date(lead.created_at).getTime() > 86_400_000;
                    const detail = [
                      ...PAYLOAD_ORDER.filter((key) => lead.payload[key]).map((key) => payloadValue(key, lead.payload[key])),
                      ...Object.entries(lead.payload)
                        .filter(([key]) => !(PAYLOAD_ORDER as readonly string[]).includes(key))
                        .map(([, value]) => value),
                    ].join(" · ");
                    return (
                      <article key={lead.id} className="admin-card admin-lead-card">
                        <div className="admin-lead-main">
                          <h3>{lead.name}</h3>
                          <p className="admin-lead-meta">
                            {lead.kind === "partner" ? "Kemitraan vendor" : "Pesanan undangan"}
                            {lead.source ? ` · ${lead.source}` : ""} · {ageLabel(lead.created_at, now)}
                            {waiting && <span className="admin-lead-waiting"> · menunggu &gt; 1 hari</span>}
                            {" · "}+{lead.whatsapp}
                          </p>
                          {detail && <p className="admin-lead-detail">{detail}</p>}
                        </div>
                        {!readOnly && stage === "baru" && (
                          <div className="admin-lead-action">
                            <a className="admin-btn admin-btn-primary" href={waLink(lead)} target="_blank" rel="noopener noreferrer">
                              Chat WhatsApp
                            </a>
                          </div>
                        )}
                        {!readOnly && stage === "dihubungi" && (
                          <div className="admin-lead-outcomes" aria-label={`Hasil akhir ${lead.name}`}>
                            {OUTCOMES.map((outcome) => (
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
                        {!readOnly && isOutcome && (
                          <div className="admin-lead-action">
                            <a className="admin-btn admin-btn-ghost" href={waLink(lead)} target="_blank" rel="noopener noreferrer">
                              Chat WhatsApp
                            </a>
                          </div>
                        )}
                        {!readOnly && (
                          <div className="admin-lead-tools" aria-label={`Aksi lead ${lead.name}`}>
                              {stage === "baru" && (
                                <button type="button" className="admin-lead-tool is-next" onClick={() => void setStatus(lead, "dihubungi")}><span aria-hidden="true">✓</span> Sudah dihubungi</button>
                              )}
                              {stage === "dihubungi" && (
                                <a className="admin-lead-tool is-next" href={waLink(lead)} target="_blank" rel="noopener noreferrer"><span aria-hidden="true">↗</span> Follow-up WhatsApp</a>
                              )}
                              {isOutcome && (
                                <button type="button" className="admin-lead-tool is-next" onClick={() => void setStatus(lead, "dihubungi")}><span aria-hidden="true">↩</span> Kembalikan ke Dihubungi</button>
                              )}
                              <details className="admin-lead-move">
                                <summary className="admin-lead-tool is-move" aria-label={`Pindah tahap ${lead.name}`}><span aria-hidden="true">⇄</span> Pindah tahap <span aria-hidden="true">▾</span></summary>
                                <div className="admin-lead-move-menu" role="menu" aria-label={`Pilih tahap ${lead.name}`}>
                                  {LEAD_STATUSES.map((status) => (
                                    <button
                                      key={status}
                                      type="button"
                                      role="menuitem"
                                      disabled={status === stage}
                                      onClick={(e) => { e.currentTarget.closest("details")?.removeAttribute("open"); void setStatus(lead, status); }}
                                    >
                                      {STATUS_LABELS[status]}{status === stage ? " · saat ini" : ""}
                                    </button>
                                  ))}
                                </div>
                              </details>
                              <button type="button" className="admin-lead-tool is-danger" onClick={() => void remove(lead)}><span aria-hidden="true">×</span> Hapus</button>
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
    </div>
  );
}
