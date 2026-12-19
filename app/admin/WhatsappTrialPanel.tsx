"use client";

import React, { useCallback, useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-client";
import { useToast } from "../Toast";
import { isLikelyWhatsappNumber } from "@/lib/member-plan-display";

type WhatsappStatus = {
  status:
    | "claimed"
    | "not_claimed"
    | "released"
    | "conflict"
    | "no_number"
    | "schema_missing";
  maskedWhatsapp: string | null;
  hasNumber: boolean;
  numberValid: boolean;
  numberChangedFromClaim: boolean | null;
  claimedAt: string | null;
  trialState: string;
};

const STATUS_TEXT: Record<WhatsappStatus["status"], string> = {
  claimed: "Nomor sudah diklaim untuk trial akun ini.",
  not_claimed:
    "Nomor belum diklaim. Klaim tercatat otomatis saat undangan trial dibuat.",
  released:
    "Klaim nomor pernah dilepas admin. Hubungi admin bila kamu perlu trial lagi.",
  conflict: "Nomor ini tidak bisa dipakai untuk trial.",
  no_number: "Belum ada nomor WhatsApp tersimpan.",
  schema_missing: "Klaim nomor trial belum aktif. Hubungi admin Nimantra untuk mengaktifkannya.",
};

/**
 * Panel status + ganti nomor WhatsApp untuk klaim trial.
 * Jujur soal mekanisme: tidak ada kode OTP yang dikirim; nomor
 * dicatat sebagai klaim unik (satu nomor satu trial). Paket/plan
 * berbayar tidak wajib klaim nomor.
 */
export default function WhatsappTrialPanel({ member = false }: { member?: boolean } = {}) {
  const { showToast, toastNode } = useToast();
  const toast = (type: "success" | "error" | "warning", text: string) => {
    if (member) showToast(type, text);
  };
  const [numberError, setNumberError] = useState("");
  const [status, setStatus] = useState<WhatsappStatus | null>(null);
  const [number, setNumber] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const payload = await adminFetch<{ whatsapp: WhatsappStatus }>(
        "/api/account/whatsapp"
      );
      setStatus(payload.whatsapp);
    } catch {
      setStatus(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    load().then(() => {
      if (!active) return;
    });
    return () => {
      active = false;
    };
  }, [load]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (member && !isLikelyWhatsappNumber(number)) {
      setNumberError(
        number.trim()
          ? "Nomor belum terlihat seperti nomor seluler Indonesia. Contoh: 081234567890."
          : "Nomor WhatsApp wajib diisi."
      );
      toast("warning", "Periksa nomor WhatsApp di bawah field.");
      return;
    }
    setNumberError("");
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const payload = await adminFetch<{
        whatsapp: WhatsappStatus;
        claimResult: string;
        warning: string | null;
      }>("/api/account/whatsapp", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ whatsapp: number }),
      });
      setStatus(payload.whatsapp);
      setNumber("");
      if (payload.warning) {
        setError(payload.warning);
        toast("warning", payload.warning);
      } else if (payload.claimResult === "claimed") {
        setMessage("Nomor tersimpan dan tercatat sebagai klaim trial akun ini.");
        toast("success", "Nomor WhatsApp tersimpan dan tercatat sebagai klaim trial.");
      } else if (payload.claimResult === "free") {
        setMessage(
          "Nomor tersimpan. Klaim tercatat saat undangan trial dibuat."
        );
        toast("success", "Nomor WhatsApp tersimpan. Klaim tercatat saat undangan trial dibuat.");
      } else {
        setMessage("Nomor WhatsApp kontak tersimpan.");
        toast("success", "Nomor WhatsApp kontak tersimpan.");
      }
    } catch (err) {
      const text = err instanceof Error ? err.message : "Gagal menyimpan nomor";
      setError(text);
      toast("error", `Gagal menyimpan nomor WhatsApp: ${text}`);
    } finally {
      setBusy(false);
    }
  }

  if (!status) {
    // Member: placeholder setinggi panel agar Pengaturan tidak melompat.
    return member ? (
      <div className="admin-card member-whatsapp-card" style={{ marginBottom: 20 }} aria-busy="true">
        <strong className="member-panel-title" role="heading" aria-level={2}>Nomor WhatsApp &amp; trial</strong>
        <p className="admin-p" style={{ marginTop: 6 }}>Memuat status nomor WhatsApp…</p>
      </div>
    ) : null;
  }

  return (
    <div className={member ? "admin-card member-whatsapp-card" : "admin-card"} style={{ marginBottom: 20 }}>
      {member && toastNode}
      <strong className={member ? "member-panel-title" : undefined} role={member ? "heading" : undefined} aria-level={member ? 2 : undefined}>Nomor WhatsApp &amp; trial</strong>
      <p className="admin-p" style={{ marginTop: 6 }}>
        {status.maskedWhatsapp
          ? `Nomor tersimpan: ${status.maskedWhatsapp}. `
          : ""}
        {STATUS_TEXT[status.status]}
        {status.numberChangedFromClaim
          ? " Nomor kontak sekarang berbeda dari nomor klaim trial; klaim asal tetap berlaku dan ganti nomor tidak memberi trial baru."
          : ""}
        {status.hasNumber && !status.numberValid
          ? " Nomor tersimpan bukan nomor seluler Indonesia yang valid; perbarui sebelum membuat undangan trial."
          : ""}
      </p>
      <p className="admin-p" style={{ marginTop: 6 }}>
        Satu nomor WhatsApp hanya bisa dipakai satu kali trial, lintas
        akun pribadi dan vendor. Kami tidak mengirim kode OTP — nomor
        dicatat sebagai klaim unik saat undangan trial dibuat, jadi
        pastikan nomor milikmu sendiri. Membeli paket/plan berbayar
        tidak wajib klaim nomor.
      </p>
      <form
        onSubmit={handleSubmit}
        noValidate={member || undefined}
        style={{
          display: "flex",
          gap: 8,
          flexWrap: "wrap",
          marginTop: 12,
          alignItems: "end",
        }}
      >
        <div className="admin-form-group" style={{ flex: "1 1 220px", margin: 0 }}>
          <label className="admin-label" htmlFor="whatsapp-trial-number">
            Ganti nomor WhatsApp
          </label>
          <input
            id="whatsapp-trial-number"
            type="tel"
            className="admin-input"
            inputMode="tel"
            autoComplete="tel"
            placeholder="08xxxxxxxxxx"
            value={number}
            onChange={(event) => { setNumber(event.target.value); setNumberError(""); }}
            required={!member}
            aria-invalid={member && numberError ? true : undefined}
            aria-describedby={member && numberError ? "whatsapp-trial-number-error" : undefined}
          />
          {member && numberError && (
            <p id="whatsapp-trial-number-error" className="member-field-warning" role="alert">
              {numberError}
            </p>
          )}
        </div>
        <button
          type="submit"
          className="admin-btn admin-btn-primary"
          style={{ minHeight: 44 }}
          disabled={busy}
        >
          {busy ? "Menyimpan…" : "Simpan Nomor"}
        </button>
      </form>
      {message && (
        <p className="admin-p" role="status" style={{ marginTop: 8, color: "#047857" }}>
          {message}
        </p>
      )}
      {error && (
        <p className="admin-p" role="alert" style={{ marginTop: 8, color: "#dc2626" }}>
          {error}
        </p>
      )}
    </div>
  );
}
