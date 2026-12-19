"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./toast.module.css";

export type ToastType = "success" | "error" | "warning";
type ToastState = { id: number; type: ToastType; message: string } | null;

/**
 * Toast notification bersama nimantra (success / error / warning).
 * Selalu melayang di kanan atas, bisa ditutup, hilang sendiri 6,5 detik.
 * Dipakai form landing, login, onboarding, auth, dan permukaan pengguna
 * lain di luar dashboard admin. Peringatan yang melekat pada satu field
 * (mis. tanggal lampau) tetap ditampilkan tepat di bawah field-nya dan
 * toast ini menjadi pendampingnya, bukan pengganti.
 */
export function useToast() {
  const [toast, setToast] = useState<ToastState>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function armTimer(type: ToastType) {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setToast(null), type === "error" ? 10000 : 6500);
  }

  function showToast(type: ToastType, message: string) {
    setToast({ id: Date.now(), type, message });
    armTimer(type);
  }

  function pauseTimer() {
    if (timerRef.current) clearTimeout(timerRef.current);
  }

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    []
  );

  const toastNode = toast ? (
    <div
      key={toast.id}
      className={`${styles.toast} ${styles[`toast-${toast.type}`]}`}
      role={toast.type === "success" ? "status" : "alert"}
      aria-live={toast.type === "success" ? "polite" : "assertive"}
      onMouseEnter={pauseTimer}
      onMouseLeave={() => armTimer(toast.type)}
      onFocus={pauseTimer}
      onBlur={() => armTimer(toast.type)}
    >
      <span className={styles.toastIcon} aria-hidden="true">
        {toast.type === "success" ? "✓" : toast.type === "warning" ? "!" : "×"}
      </span>
      <p className={styles.toastText}>{toast.message}</p>
      <button
        type="button"
        className={styles.toastClose}
        aria-label="Tutup notifikasi"
        onClick={() => setToast(null)}
      >
        ×
      </button>
    </div>
  ) : null;

  return { showToast, toastNode };
}
