"use client";

import React, { useRef, useState } from "react";
import { adminFetch } from "@/lib/admin-client";
import { REPLACE_CONFIRM } from "@/lib/fizah-replace";
import { formatBytes } from "@/lib/media-copy-r2";
import { useToast } from "@/app/Toast";

// Panel sekali pakai: replace folder Supabase fizah-hanif dengan set
// bersih repo sebelum salin media lama ke R2. Dihapus bersama panel
// salin R2 dalam PR pembersihan setelah flip MEDIA_BACKEND=r2 stabil.

type Summary = {
  oldFiles: number;
  oldBytes: number;
  cleanFiles: number;
  cleanBytes: number;
  uploadFiles: number;
  sameSizeFiles: number;
  deleteFiles: number;
  deleteBytes: number;
  deletePaths: string[];
  bucketFiles: number;
  bucketBytes: number;
  projectedBucketFiles: number;
  projectedBucketBytes: number;
  truncated: boolean;
};

type ApplyResult = Summary & {
  mode: "apply";
  phase: "upload" | "delete";
  uploaded: number;
  deleted: number;
  failures: { path: string; error: string }[];
  nextCursor: number;
  done: boolean;
  remainingUpload: number;
  remainingDelete: number;
};

export default function FizahReplacePanel() {
  const { showToast, confirmDialog } = useToast();
  const [dryRun, setDryRun] = useState<Summary | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [failures, setFailures] = useState<ApplyResult["failures"]>([]);
  const [busy, setBusy] = useState<"dry-run" | "apply" | null>(null);
  const stopRef = useRef(false);

  async function runDryRun() {
    setBusy("dry-run");
    try {
      const result = await adminFetch<Summary & { mode: "dry-run" }>(
        "/api/admin/storage/replace-fizah-hanif",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ mode: "dry-run" }),
        }
      );
      setDryRun(result);
      showToast(
        "success",
        `Dry-run: folder lama ${result.oldFiles} file/${formatBytes(result.oldBytes)}, set bersih ${result.cleanFiles} file/${formatBytes(result.cleanBytes)}.`
      );
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Dry-run gagal");
    } finally {
      setBusy(null);
    }
  }

  async function runApply() {
    if (!dryRun) return;
    const confirmed = await confirmDialog(
      `Replace folder fizah-hanif? ${dryRun.cleanFiles} file set bersih diunggah dan diverifikasi di Supabase+R2 dulu, baru ${dryRun.deleteFiles} file lama di luar set bersih dihapus permanen dari kedua backend. Folder lain tidak disentuh.`,
      { confirmLabel: "Replace sekarang", danger: true }
    );
    if (!confirmed) return;
    setBusy("apply");
    stopRef.current = false;
    setFailures([]);
    let cursor = 0;
    let uploaded = 0;
    let deleted = 0;
    try {
      for (;;) {
        if (stopRef.current) {
          showToast(
            "warning",
            "Replace dihentikan. Aman dilanjutkan: unggah idempoten, file lama belum dihapus sebelum verifikasi penuh."
          );
          break;
        }
        const result = await adminFetch<ApplyResult>(
          "/api/admin/storage/replace-fizah-hanif",
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              mode: "apply",
              cursor,
              confirm: REPLACE_CONFIRM,
            }),
          }
        );
        uploaded += result.uploaded;
        deleted += result.deleted;
        cursor = result.nextCursor;
        setProgress(
          `Fase ${result.phase === "upload" ? "unggah" : "hapus"}: ${uploaded} file terunggah+terverifikasi, ${deleted} file lama terhapus, sisa unggah ${result.remainingUpload}, sisa hapus ${result.remainingDelete}.`
        );
        if (result.failures.length > 0) {
          setFailures(result.failures);
          showToast(
            "error",
            `${result.failures.length} file gagal. File lama tidak dihapus sebelum verifikasi penuh; periksa daftar di bawah lalu jalankan lagi.`
          );
          break;
        }
        if (result.done) {
          showToast(
            "success",
            `Selesai: fizah-hanif kini ${result.cleanFiles} file/${formatBytes(result.cleanBytes)}. Lanjut dry-run panel salin R2 di bawah.`
          );
          setDryRun(null);
          break;
        }
      }
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Replace gagal");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      className="admin-card admin-section-card"
      aria-labelledby="fizah-replace-title"
      style={{ marginTop: 16 }}
    >
      <h2 className="admin-h2" id="fizah-replace-title">
        Replace Folder Fizah-Hanif (Sekali Pakai, Sebelum Salin R2)
      </h2>
      <p className="admin-p">
        Mengganti folder Supabase <code>fizah-hanif</code> yang lama
        dengan set bersih repo yang dipakai live/demo V1. Set bersih
        diunggah ke Supabase dan R2 lalu diverifikasi ukuran+checksum
        di kedua backend; file lama di luar set bersih baru dihapus
        permanen setelah verifikasi penuh. Folder lain tidak disentuh.
        Jalankan dry-run dulu dan periksa daftar hapusnya.
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        <button
          type="button"
          className="admin-btn"
          onClick={runDryRun}
          disabled={busy !== null}
        >
          {busy === "dry-run" ? "Memindai…" : "Dry-run (bandingkan folder)"}
        </button>
        <button
          type="button"
          className="admin-btn admin-btn-primary"
          onClick={runApply}
          disabled={busy !== null || !dryRun || dryRun.truncated}
        >
          {busy === "apply" ? "Mereplace…" : "Replace fizah-hanif sampai selesai"}
        </button>
        {busy === "apply" && (
          <button
            type="button"
            className="admin-btn admin-btn-ghost"
            onClick={() => {
              stopRef.current = true;
            }}
          >
            Berhenti setelah batch ini
          </button>
        )}
      </div>

      {dryRun && (
        <div className="admin-p" style={{ marginTop: 12 }} role="status">
          <p>
            Folder lama: <strong>{dryRun.oldFiles} file</strong>,{" "}
            <strong>{formatBytes(dryRun.oldBytes)}</strong>. Set bersih:{" "}
            <strong>{dryRun.cleanFiles} file</strong>,{" "}
            <strong>{formatBytes(dryRun.cleanBytes)}</strong> (
            {dryRun.uploadFiles} belum ada/ukuran beda,{" "}
            {dryRun.sameSizeFiles} ukuran sudah sama). Akan dihapus
            setelah verifikasi: <strong>{dryRun.deleteFiles} file</strong>{" "}
            ({formatBytes(dryRun.deleteBytes)}). Bucket:{" "}
            {dryRun.bucketFiles} file/{formatBytes(dryRun.bucketBytes)} →{" "}
            <strong>
              {dryRun.projectedBucketFiles} file/
              {formatBytes(dryRun.projectedBucketBytes)}
            </strong>
            .
            {dryRun.truncated &&
              " Inventaris terpotong pagar keamanan: apply dinonaktifkan."}
          </p>
          {dryRun.deletePaths.length > 0 && (
            <details style={{ marginTop: 8 }}>
              <summary>Daftar file lama yang akan dihapus</summary>
              <ul>
                {dryRun.deletePaths.map((path) => (
                  <li key={path}>
                    <code>{path}</code>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      {progress && (
        <p
          className="admin-p"
          style={{ marginTop: 12 }}
          role="status"
          aria-live="polite"
        >
          {progress}
        </p>
      )}
      {failures.length > 0 && (
        <div className="admin-alert error" role="alert" style={{ marginTop: 12 }}>
          <span>
            File gagal:{" "}
            {failures
              .map((failure) => `${failure.path} (${failure.error})`)
              .join("; ")}
          </span>
        </div>
      )}
    </section>
  );
}
