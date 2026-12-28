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

const STATUS_LABELS: Record<string, string> = {
  baru: "Baru",
  dihubungi: "Dihubungi",
  selesai: "Selesai",
  arsip: "Arsip",
};

function formatWib(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date) + " WIB";
}

export default function AdminLeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<"all" | "order" | "partner">("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [invitingId, setInvitingId] = useState<string | null>(null);
  const [readOnly, setReadOnly] = useState(false);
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
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(
    () =>
      leads.filter(
        (lead) =>
          (kindFilter === "all" || lead.kind === kindFilter) &&
          (statusFilter === "all" || lead.status === statusFilter)
      ),
    [leads, kindFilter, statusFilter]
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
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memperbarui status");
      void load();
    }
  }

  async function invite(lead: Lead) {
    const email = await promptDialog(
      `Undang ${lead.name} menjadi akun. Email tujuan undangan:`
    );
    if (!email) return;
    const reason = await promptDialog("Alasan undangan (wajib, tercatat di audit):");
    if (!reason || reason.trim().length < 3) {
      setError("Alasan undangan wajib diisi minimal 3 karakter."); showToast("warning", "Alasan undangan wajib diisi minimal 3 karakter.");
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
      showToast(
        "success",
        result.existing
          ? "Email sudah punya akun; lead ditandai terkonversi ke akun itu."
          : "Undangan akun terkirim ke email tujuan."
      );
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

  return (
    <div style={{ display: "grid", gap: "1.25rem", width: "100%" }}>
      <div className="admin-page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="admin-h1">Kiriman Masuk</h1>
          <p className="admin-p">
            Pengajuan dari form pesanan dan form kemitraan vendor tersimpan di sini
            {newCount > 0 ? ` — ${newCount} belum ditindaklanjuti.` : "."}
            {readOnly ? " Mode operator baca-saja: nomor tersamar, status tidak bisa diubah." : ""}
          </p>
        </div>
        <button type="button" className="admin-btn admin-btn-ghost" onClick={() => void load()}>
          Muat Ulang
        </button>
      </div>

      <div className="admin-card admin-filter-bar" style={{ marginBottom: 0, alignItems: "end" }}>
        <label style={{ display: "grid", gap: "0.35rem", flex: "1 1 220px", minWidth: "min(220px, 100%)" }}>
          <span className="admin-label">Jenis</span>
          <select className="admin-input admin-filter-select" style={{ width: "100%" }} value={kindFilter} onChange={(e) => setKindFilter(e.target.value as typeof kindFilter)}>
            <option value="all">Semua</option>
            <option value="order">Pesanan undangan</option>
            <option value="partner">Kemitraan vendor</option>
          </select>
        </label>
        <label style={{ display: "grid", gap: "0.35rem", flex: "1 1 220px", minWidth: "min(220px, 100%)" }}>
          <span className="admin-label">Status</span>
          <select className="admin-input admin-filter-select" style={{ width: "100%" }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">Semua</option>
            {LEAD_STATUSES.map((status) => (
              <option key={status} value={status}>{STATUS_LABELS[status]}</option>
            ))}
          </select>
        </label>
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
            Belum ada kiriman{kindFilter !== "all" || statusFilter !== "all" ? " untuk filter ini" : ""}.
            Kiriman baru dari form pesanan dan kemitraan akan muncul di sini.
          </p>
        </div>
      ) : (
        visible.map((lead) => (
          <article key={lead.id} className="admin-card" style={{ padding: "1.25rem", display: "grid", gap: "0.75rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap", alignItems: "flex-start" }}>
              <div>
                <strong style={{ fontSize: "1.05rem" }}>{lead.name}</strong>{" "}
                <span className="admin-helper">
                  {lead.kind === "partner" ? "Kemitraan vendor" : "Pesanan undangan"}
                  {lead.source ? ` · dari ${lead.source}` : ""} · {formatWib(lead.created_at)}
                </span>
                <div className="admin-helper" style={{ marginTop: 2 }}>WhatsApp: +{lead.whatsapp}</div>
                {lead.converted_account_id && (
                  <div className="admin-helper" style={{ marginTop: 2 }}>
                    Sudah menjadi akun{lead.converted_at ? ` sejak ${formatWib(lead.converted_at)}` : ""}.
                  </div>
                )}
              </div>
              <label style={{ display: "grid", gap: "0.35rem", flex: "1 1 220px", minWidth: "min(220px, 100%)" }}>
                <span className="admin-label">Status</span>
                <select className="admin-input" value={lead.status} disabled={readOnly} onChange={(e) => void setStatus(lead, e.target.value)}>
                  {LEAD_STATUSES.map((status) => (
                    <option key={status} value={status}>{STATUS_LABELS[status]}</option>
                  ))}
                </select>
              </label>
            </div>
            {Object.keys(lead.payload).length > 0 && (
              <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "0.5rem 1.5rem", margin: 0 }}>
                {Object.entries(lead.payload).map(([key, value]) => (
                  <div key={key}>
                    <dt className="admin-helper">{PAYLOAD_LABELS[key] ?? key}</dt>
                    <dd style={{ margin: 0, fontWeight: 600 }}>{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {!readOnly && (
            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
              <a
                className="admin-btn admin-btn-primary"
                href={`https://wa.me/${lead.whatsapp}?text=${encodeURIComponent(
                  lead.kind === "partner"
                    ? `Halo ${lead.name}, terima kasih sudah mengajukan kemitraan vendor Ulemika. Kami tindak lanjuti di sini ya.`
                    : `Halo ${lead.name}, terima kasih sudah mengisi form pesanan undangan Ulemika. Kami bantu lanjutkan di sini ya.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Chat WhatsApp
              </a>
              {!lead.converted_account_id && (
                <button type="button" className="admin-btn admin-btn-ghost" disabled={invitingId !== null} onClick={() => void invite(lead)}>
                  {invitingId === lead.id ? "Mengundang…" : "Undang Jadi Akun"}
                </button>
              )}
              <button type="button" className="admin-btn admin-btn-danger" onClick={() => void remove(lead)}>
                Hapus
              </button>
            </div>
            )}
          </article>
        ))
      )}
    </div>
  );
}
