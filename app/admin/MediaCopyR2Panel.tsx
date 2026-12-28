"use client";

import React, { useRef, useState } from "react";
import { adminFetch } from "@/lib/admin-client";
import { formatBytes, type FolderSummary } from "@/lib/media-copy-r2";
import { useToast } from "@/app/Toast";

// Panel sekali pakai Tahap 3: salin media lama Supabase ke R2 lewat
// endpoint super_admin. Dihapus bersama endpoint setelah flip
// MEDIA_BACKEND=r2 stabil (docs/migrasi-media-r2.md).

type DryRunResult = {
  mode: "dry-run";
  totalFiles: number;
  totalBytes: number;
  folders: FolderSummary[];
  truncated: boolean;
  batchLimits: { maxFiles: number; maxBytes: number };
  estimatedBatches: number;
};

type ApplyResult = Omit<DryRunResult, "mode"> & {
  mode: "apply";
  attempted: number;
  copied: number;
  skippedSameSize: number;
  bytesCopied: number;
  failures: { path: string; error: string }[];
  nextCursor: string;
  done: boolean;
  remainingFiles: number;
  remainingBytes: number;
  timeBudgetHit: boolean;
};

type Progress = {
  batches: number;
  copied: number;
  skipped: number;
  bytesCopied: number;
  remainingFiles: number;
  done: boolean;
};

export default function MediaCopyR2Panel() {
  const { showToast } = useToast();
  const [dryRun, setDryRun] = useState<DryRunResult | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [failures, setFailures] = useState<ApplyResult["failures"]>([]);
  const [busy, setBusy] = useState<"dry-run" | "apply" | null>(null);
  const stopRef = useRef(false);

  async function runDryRun() {
    setBusy("dry-run");
    try {
      const result = await adminFetch<DryRunResult>(
        "/api/admin/storage/copy-to-r2",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ mode: "dry-run" }),
        }
      );
      setDryRun(result);
      showToast(
        "success",
        `Dry-run: ${result.totalFiles} file, ${formatBytes(result.totalBytes)}, ${result.folders.length} folder.`
      );
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Dry-run gagal"
      );
    } finally {
      setBusy(null);
    }
  }

  async function runApply() {
    setBusy("apply");
    stopRef.current = false;
    setFailures([]);
    let cursor = "";
    const total: Progress = {
      batches: 0,
      copied: 0,
      skipped: 0,
      bytesCopied: 0,
      remainingFiles: dryRun?.totalFiles ?? 0,
      done: false,
    };
    setProgress({ ...total });
    try {
      for (;;) {
        if (stopRef.current) {
          showToast(
            "warning",
            "Penyalinan dihentikan. Aman dilanjutkan kapan pun: file yang sudah ada di R2 dilewati."
          );
          break;
        }
        const result = await adminFetch<ApplyResult>(
          "/api/admin/storage/copy-to-r2",
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ mode: "apply", cursor }),
          }
        );
        total.batches += 1;
        total.copied += result.copied;
        total.skipped += result.skippedSameSize;
        total.bytesCopied += result.bytesCopied;
        total.remainingFiles = result.remainingFiles;
        total.done = result.done;
        setProgress({ ...total });
        cursor = result.nextCursor;
        if (result.failures.length > 0) {
          setFailures(result.failures);
          showToast(
            "error",
            `${result.failures.length} file gagal disalin. Periksa daftar di bawah, lalu jalankan lagi untuk mencoba ulang dari file gagal pertama.`
          );
          break;
        }
        if (result.done) {
          showToast(
            "success",
            `Selesai: ${total.copied} disalin, ${total.skipped} sudah ada di R2, 0 gagal.`
          );
          break;
        }
      }
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Penyalinan gagal"
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      className="admin-card admin-section-card"
      aria-labelledby="media-copy-r2-title"
      style={{ marginTop: 16 }}
    >
      <h2 className="admin-h2" id="media-copy-r2-title">
        Salin Media Lama ke R2 (Sekali Pakai)
      </h2>
      <p className="admin-p">
        Menyalin seluruh bucket Supabase <code>invitations</code> ke R2
        dengan path yang sama, per batch{" "}
        {dryRun
          ? `${dryRun.batchLimits.maxFiles} file / ${formatBytes(dryRun.batchLimits.maxBytes)}`
          : "25 file / 32 MiB"}
        . Sumber tidak pernah dihapus, dan file yang sudah ada di R2
        dengan ukuran sama dilewati, jadi aman diulang atau dihentikan
        di tengah. Jalankan dry-run dulu, lalu salin sampai selesai
        tanpa gagal sebelum flip <code>MEDIA_BACKEND=r2</code>.
      </p>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        <button
          type="button"
          className="admin-btn"
          onClick={runDryRun}
          disabled={busy !== null}
        >
          {busy === "dry-run" ? "Memindai…" : "Dry-run (cek isi bucket)"}
        </button>
        <button
          type="button"
          className="admin-btn admin-btn-primary"
          onClick={runApply}
          disabled={busy !== null || !dryRun || dryRun.truncated}
        >
          {busy === "apply" ? "Menyalin…" : "Salin ke R2 sampai selesai"}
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
        <>
          <p className="admin-p" style={{ marginTop: 12 }} role="status">
            Total <strong>{dryRun.totalFiles} file</strong>,{" "}
            <strong>{formatBytes(dryRun.totalBytes)}</strong>, perkiraan{" "}
            {dryRun.estimatedBatches} batch.
            {dryRun.truncated &&
              " Inventaris terpotong pagar keamanan: apply dinonaktifkan."}
          </p>
          <div className="admin-table-container" style={{ marginTop: 8 }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Folder</th>
                  <th>File</th>
                  <th>Ukuran</th>
                </tr>
              </thead>
              <tbody>
                {dryRun.folders.map((row) => (
                  <tr key={row.folder}>
                    <td>{row.folder}</td>
                    <td>{row.files}</td>
                    <td>{formatBytes(row.bytes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {progress && (
        <p className="admin-p" style={{ marginTop: 12 }} role="status" aria-live="polite">
          Batch {progress.batches}: {progress.copied} disalin (
          {formatBytes(progress.bytesCopied)}), {progress.skipped} sudah
          ada di R2, sisa {progress.remainingFiles} file
          {progress.done ? " — selesai, 0 gagal." : "."}
        </p>
      )}

      {failures.length > 0 && (
        <div className="admin-alert error" role="alert" style={{ marginTop: 12 }}>
          <span>
            File gagal:{" "}
            {failures.map((failure) => `${failure.path} (${failure.error})`).join("; ")}
          </span>
        </div>
      )}
    </section>
  );
}
