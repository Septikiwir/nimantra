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

const PAYLOAD_LABELS: Record<string, string> = {
  couple: "Nama mempelai",
  eventDate: "Tanggal acara",
  themeCategory: "Gaya tema",
  packageName: "Paket",
  templateName: "Template pilihan",
  partnerPath: "Jalur kemitraan",
  businessName: "Nama usaha",
  city: "Kota layanan",
  businessType: "Jenis usaha",
  monthlyClients: "Perkiraan klien/bulan",
  note: "Catatan",
};

/* Funnel: tahap yang benar-benar tersimpan di database (baru → dihubungi →
   selesai) plus "Jadi akun" yang diturunkan dari converted_account_id.
   Arsip bukan tahap funnel, melainkan keluaran samping. */
const STAGES = [
  { key: "baru", label: "1 · Baru masuk", hint: "Belum dihubungi", next: "Hubungi lewat WhatsApp, lalu tandai sudah dihubungi." },
  { key: "dihubungi", label: "2 · Sudah dihubungi", hint: "Menunggu keputusan", next: "Follow-up, lalu undang jadi akun bila sepakat." },
  { key: "jadi-akun", label: "3 · Jadi akun", hint: "Sudah terkonversi", next: "Akun sudah dibuat. Tandai selesai bila urusan beres." },
  { key: "selesai", label: "4 · Selesai", hint: "Urusan beres", next: "Tidak ada tindakan wajib. Arsipkan bila ingin rapi." },
] as const;

const STATUS_LABELS: Record<string, string> = {
  baru: "Baru masuk",
  dihubungi: "Sudah dihubungi",
  selesai: "Selesai",
  arsip: "Arsip",
};

function stageKey(lead: Lead): string {
  if (lead.status === "arsip") return "arsip";
  if (lead.converted_account_id && lead.status !== "selesai") return "jadi-akun";
  return lead.status;
}

function formatWib(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  }).format(date) + " WIB";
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
  const label = new Intl.DateTimeFormat("id-ID", {
    timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric",
  }).format(date);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const diff = Math.round((Date.parse(value) - Date.parse(today)) / 86_400_000);
  if (diff === 0) return `${label} · hari ini`;
  if (diff > 0) return `${label} · ${diff} hari lagi`;
  return `${label} · sudah lewat ${-diff} hari`;
}

function payloadValue(key: string, value: string): string {
  return key === "eventDate" ? formatEventDate(value) : value;
}

export default function AdminLeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<"all" | "order" | "partner">("all");
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [invitingId, setInvitingId] = useState<string | null>(null);
  const [readOnly, setReadOnly] = useState(false);
  const [now] = useState(() => Date.now());
  const { showToast, confirmDialog, promptDialog } = useToast();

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

  /* Prioritas tindak lanjut: yang baru dan paling lama menunggu di atas,
     lalu yang sudah dihubungi; selesai/arsip paling bawah. */
  const visible = useMemo(() => {
    const rank: Record<string, number> = { baru: 0, dihubungi: 1, "jadi-akun": 2, selesai: 3, arsip: 4 };
    return kindLeads
      .filter((lead) => stageFilter === "all" || stageKey(lead) === stageFilter)
      .slice()
      .sort((a, b) =>
        (rank[stageKey(a)] ?? 9) - (rank[stageKey(b)] ?? 9) ||
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
  }, [kindLeads, stageFilter]);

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

  async function invite(lead: Lead) {
    const email = await promptDialog(`Undang ${lead.name} menjadi akun. Email tujuan undangan:`);
    if (!email) return;
    const reason = await promptDialog("Alasan undangan (wajib, tercatat di audit):");
    if (!reason || reason.trim().length < 3) {
      setError("Alasan undangan wajib diisi minimal 3 karakter.");
      showToast("warning", "Alasan undangan wajib diisi minimal 3 karakter.");
      return;
    }
    if (!(await confirmDialog(`Kirim undangan akun ke ${email}?`, { confirmLabel: "Kirim undangan" }))) return;
    setInvitingId(lead.id);
    try {
      const result = await adminFetch<{ invited: boolean; existing: boolean }>(
        `/api/admin/leads/${lead.id}/invite`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            accountKind: lead.kind === "partner" ? "vendor" : "personal",
            displayName: lead.name,
            whatsapp: lead.whatsapp,
            reason: reason.trim(),
            idempotencyKey: `lead-invite-${crypto.randomUUID()}`,
          }),
        }
      );
      setError(null);
      showToast("success", result.existing
        ? "Email sudah punya akun; lead ditandai terkonversi ke akun itu."
        : "Undangan akun terkirim ke email tujuan.");
      void load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengundang akun");
    } finally {
      setInvitingId(null);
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
            Ikuti funnel dari kiri ke kanan: baru masuk → dihubungi → jadi akun → selesai.
            {newCount > 0 ? ` ${newCount} lead baru belum dihubungi.` : " Tidak ada lead baru yang menunggu."}
            {readOnly ? " Mode operator baca-saja: nomor tersamar, tahap tidak bisa diubah." : ""}
          </p>
        </div>
        <button type="button" className="admin-btn admin-btn-ghost" onClick={() => void load()}>
          Muat Ulang
        </button>
      </div>

      <section className="admin-card admin-lead-funnel" aria-label="Funnel kiriman masuk">
        <div className="admin-lead-funnel-head">
          <strong>Funnel tindak lanjut</strong>
          <span>Klik tahap untuk menyaring daftar di bawah.</span>
        </div>
        <div className="admin-lead-funnel-track">
          {STAGES.map((stage, index) => (
            <React.Fragment key={stage.key}>
              {index > 0 && <span className="admin-lead-funnel-arrow" aria-hidden="true">→</span>}
              <button
                type="button"
                className={`admin-lead-stage${stageFilter === stage.key ? " is-active" : ""}`}
                aria-pressed={stageFilter === stage.key}
                onClick={() => setStageFilter(stageFilter === stage.key ? "all" : stage.key)}
              >
                <span className="admin-lead-stage-label">{stage.label}</span>
                <span className="admin-lead-stage-count">{stageCounts[stage.key] ?? 0}</span>
                <span className="admin-lead-stage-hint">{stage.hint}</span>
              </button>
            </React.Fragment>
          ))}
        </div>
        <div className="admin-lead-funnel-foot">
          <button
            type="button"
            className={`admin-lead-archive-chip${stageFilter === "arsip" ? " is-active" : ""}`}
            aria-pressed={stageFilter === "arsip"}
            onClick={() => setStageFilter(stageFilter === "arsip" ? "all" : "arsip")}
          >
            Arsip · {stageCounts.arsip ?? 0}
          </button>
          {stageFilter !== "all" && (
            <button type="button" className="admin-lead-archive-chip" onClick={() => setStageFilter("all")}>
              Tampilkan semua tahap
            </button>
          )}
        </div>
      </section>

      <div className="admin-card admin-filter-bar" style={{ marginBottom: 0, alignItems: "end" }}>
        <label style={{ display: "grid", gap: "0.35rem", flex: "1 1 220px", minWidth: "min(220px, 100%)" }}>
          <span className="admin-label">Jenis kiriman</span>
          <select className="admin-input admin-filter-select" style={{ width: "100%" }} value={kindFilter} onChange={(e) => setKindFilter(e.target.value as typeof kindFilter)}>
            <option value="all">Semua</option>
            <option value="order">Pesanan undangan</option>
            <option value="partner">Kemitraan vendor</option>
          </select>
        </label>
        <p className="admin-lead-sort-note">Urutan: prioritas tindak lanjut, yang paling lama menunggu di atas.</p>
      </div>

      {error && (
        <div className="admin-card" style={{ padding: "1rem 1.25rem", color: "#b91c1c" }} role="alert">
          {error}
        </div>
      )}
      {loading ? (
        <p className="admin-p">Memuat kiriman…</p>
      ) : visible.length === 0 && !error ? (
        <div className="admin-card" style={{ padding: "2rem", textAlign: "center" }}>
          <p className="admin-p" style={{ margin: 0 }}>
            Belum ada kiriman{kindFilter !== "all" || stageFilter !== "all" ? " untuk filter ini" : ""}.
            Kiriman baru dari form pesanan dan kemitraan akan muncul di sini.
          </p>
        </div>
      ) : (
        visible.map((lead) => {
          const stage = stageKey(lead);
          const stageInfo = STAGES.find((s) => s.key === stage);
          const waiting = stage === "baru" && now - new Date(lead.created_at).getTime() > 86_400_000;
          const entries = PAYLOAD_ORDER
            .filter((key) => lead.payload[key])
            .map((key) => [key, lead.payload[key]] as const);
          const extra = Object.entries(lead.payload).filter(
            ([key]) => !(PAYLOAD_ORDER as readonly string[]).includes(key)
          );
          return (
            <article key={lead.id} className={`admin-card admin-lead-card stage-${stage}`}>
              <header className="admin-lead-head">
                <div className="admin-lead-identity">
                  <h2>{lead.name}</h2>
                  <p>
                    {lead.kind === "partner" ? "Kemitraan vendor" : "Pesanan undangan"}
                    {lead.source ? ` · dari ${lead.source}` : ""}
                    {" · "}{formatWib(lead.created_at)} ({ageLabel(lead.created_at, now)})
                  </p>
                  <p className="admin-lead-wa">WhatsApp <strong>+{lead.whatsapp}</strong></p>
                  {lead.converted_account_id && (
                    <p className="admin-lead-converted">
                      Sudah menjadi akun{lead.converted_at ? ` sejak ${formatWib(lead.converted_at)}` : ""}.
                    </p>
                  )}
                </div>
                <div className="admin-lead-badges">
                  <span className={`admin-lead-badge stage-${stage}`}>
                    {stage === "arsip" ? "Arsip" : stageInfo?.label}
                  </span>
                  {waiting && <span className="admin-lead-badge is-waiting">Menunggu &gt; 1 hari</span>}
                </div>
              </header>

              {(entries.length > 0 || extra.length > 0) && (
                <dl className="admin-lead-details">
                  {[...entries, ...extra].map(([key, value]) => (
                    <div key={key} className={key === "note" ? "is-wide" : undefined}>
                      <dt>{PAYLOAD_LABELS[key] ?? key}</dt>
                      <dd>{payloadValue(key, value)}</dd>
                    </div>
                  ))}
                </dl>
              )}

              <div className="admin-lead-next">
                <div>
                  <span>Langkah berikutnya</span>
                  <p>{stage === "arsip"
                    ? "Lead diarsipkan. Kembalikan ke funnel bila perlu ditindaklanjuti lagi."
                    : stageInfo?.next}</p>
                </div>
                {!readOnly && (
                  <div className="admin-lead-actions">
                    {stage === "baru" && (
                      <>
                        <a className="admin-btn admin-btn-primary" href={waLink(lead)} target="_blank" rel="noopener noreferrer">
                          Chat WhatsApp
                        </a>
                        <button type="button" className="admin-btn admin-btn-ghost" onClick={() => void setStatus(lead, "dihubungi")}>
                          Tandai Sudah Dihubungi
                        </button>
                      </>
                    )}
                    {stage === "dihubungi" && (
                      <>
                        <button type="button" className="admin-btn admin-btn-primary" disabled={invitingId !== null} onClick={() => void invite(lead)}>
                          {invitingId === lead.id ? "Mengundang…" : "Undang Jadi Akun"}
                        </button>
                        <a className="admin-btn admin-btn-ghost" href={waLink(lead)} target="_blank" rel="noopener noreferrer">
                          Follow-up WhatsApp
                        </a>
                        <button type="button" className="admin-btn admin-btn-ghost" onClick={() => void setStatus(lead, "selesai")}>
                          Tandai Selesai
                        </button>
                      </>
                    )}
                    {stage === "jadi-akun" && (
                      <>
                        <button type="button" className="admin-btn admin-btn-primary" onClick={() => void setStatus(lead, "selesai")}>
                          Tandai Selesai
                        </button>
                        <a className="admin-btn admin-btn-ghost" href={waLink(lead)} target="_blank" rel="noopener noreferrer">
                          Chat WhatsApp
                        </a>
                      </>
                    )}
                    {stage === "selesai" && (
                      <>
                        <button type="button" className="admin-btn admin-btn-ghost" onClick={() => void setStatus(lead, "arsip")}>
                          Arsipkan
                        </button>
                        <a className="admin-btn admin-btn-ghost" href={waLink(lead)} target="_blank" rel="noopener noreferrer">
                          Chat WhatsApp
                        </a>
                      </>
                    )}
                    {stage === "arsip" && (
                      <button type="button" className="admin-btn admin-btn-ghost" onClick={() => void setStatus(lead, "baru")}>
                        Kembalikan ke Baru Masuk
                      </button>
                    )}
                  </div>
                )}
              </div>

              {!readOnly && (
                <footer className="admin-lead-foot">
                  <label>
                    <span>Pindah tahap manual</span>
                    <select
                      className="admin-input admin-lead-stage-select"
                      value={lead.status}
                      onChange={(e) => void setStatus(lead, e.target.value)}
                    >
                      {LEAD_STATUSES.map((status) => (
                        <option key={status} value={status}>{STATUS_LABELS[status]}</option>
                      ))}
                    </select>
                  </label>
                  <button type="button" className="admin-btn admin-btn-danger" onClick={() => void remove(lead)}>
                    Hapus
                  </button>
                </footer>
              )}
            </article>
          );
        })
      )}
    </div>
  );
}
