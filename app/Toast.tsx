"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import styles from "./toast.module.css";

export type ToastType = "success" | "error" | "warning";

type ToastItem = { id: number; type: ToastType; message: string };
type DialogState =
  | {
      kind: "confirm";
      message: string;
      confirmLabel: string;
      danger: boolean;
      resolve: (value: boolean) => void;
    }
  | {
      kind: "prompt";
      message: string;
      defaultValue: string;
      resolve: (value: string | null) => void;
    }
  | null;

type ToastApi = {
  showToast: (type: ToastType, message: string) => void;
  confirmDialog: (
    message: string,
    options?: { confirmLabel?: string; danger?: boolean }
  ) => Promise<boolean>;
  promptDialog: (message: string, defaultValue?: string) => Promise<string | null>;
};

const ToastContext = createContext<ToastApi | null>(null);

const TITLES: Record<ToastType, string> = {
  success: "Berhasil",
  warning: "Perlu perhatian",
  error: "Terjadi kesalahan",
};

/**
 * Sistem notifikasi bersama Ulemika: toast success/error/warning
 * melayang di pojok kanan atas dengan brand identity homepage
 * (beige, biru #0156fc, navy #021d55, Plus Jakarta Sans + Fraunces),
 * plus dialog konfirmasi/input bermerek pengganti confirm()/prompt()
 * bawaan browser. Dipasang sekali di root layout sehingga semua
 * permukaan (landing, login, member, admin, portal tamu) memakai
 * sistem yang sama. Peringatan yang melekat pada satu field tetap
 * tampil di bawah field-nya; toast menjadi pendampingnya.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [promptValue, setPromptValue] = useState("");
  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
  const dialogInputRef = useRef<HTMLInputElement | null>(null);
  const dialogConfirmRef = useRef<HTMLButtonElement | null>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);

  const dismiss = useCallback((id: number) => {
    const timer = timersRef.current.get(id);
    if (timer) clearTimeout(timer);
    timersRef.current.delete(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const armTimer = useCallback(
    (item: ToastItem) => {
      const existing = timersRef.current.get(item.id);
      if (existing) clearTimeout(existing);
      timersRef.current.set(
        item.id,
        setTimeout(() => dismiss(item.id), item.type === "error" ? 10000 : 6500)
      );
    },
    [dismiss]
  );

  const showToast = useCallback(
    (type: ToastType, message: string) => {
      const item: ToastItem = { id: Date.now() + Math.random(), type, message };
      setToasts((prev) => [...prev.slice(-2), item]);
      armTimer(item);
    },
    [armTimer]
  );

  const openDialog = useCallback((next: NonNullable<DialogState>) => {
    lastFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDialog(next);
  }, []);

  const confirmDialog = useCallback<ToastApi["confirmDialog"]>(
    (message, options) =>
      new Promise<boolean>((resolve) => {
        openDialog({
          kind: "confirm",
          message,
          confirmLabel: options?.confirmLabel ?? "Lanjutkan",
          danger: options?.danger ?? false,
          resolve,
        });
      }),
    [openDialog]
  );

  const promptDialog = useCallback<ToastApi["promptDialog"]>(
    (message, defaultValue = "") =>
      new Promise<string | null>((resolve) => {
        setPromptValue(defaultValue);
        openDialog({ kind: "prompt", message, defaultValue, resolve });
      }),
    [openDialog]
  );

  const closeDialog = useCallback(
    (value: boolean | string | null) => {
      if (!dialog) return;
      if (dialog.kind === "confirm") dialog.resolve(value === true);
      else dialog.resolve(typeof value === "string" ? value : null);
      setDialog(null);
      lastFocusRef.current?.focus?.();
    },
    [dialog]
  );

  useEffect(() => {
    if (!dialog) return;
    if (dialog.kind === "prompt") dialogInputRef.current?.focus();
    else dialogConfirmRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDialog(dialog.kind === "confirm" ? false : null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog, closeDialog]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => timers.forEach((t) => clearTimeout(t));
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, confirmDialog, promptDialog }}>
      {children}
      <div className={styles.toastStack} aria-label="Notifikasi">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`${styles.toast} ${styles[`toast-${toast.type}`]}`}
            role={toast.type === "success" ? "status" : "alert"}
            aria-live={toast.type === "success" ? "polite" : "assertive"}
            onMouseEnter={() => {
              const timer = timersRef.current.get(toast.id);
              if (timer) clearTimeout(timer);
            }}
            onMouseLeave={() => armTimer(toast)}
            onFocus={() => {
              const timer = timersRef.current.get(toast.id);
              if (timer) clearTimeout(timer);
            }}
            onBlur={() => armTimer(toast)}
          >
            <span className={styles.toastIcon} aria-hidden="true">
              {toast.type === "success" ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
              ) : toast.type === "warning" ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v9" /><circle cx="12" cy="18" r="0.5" fill="currentColor" /></svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
              )}
            </span>
            <div className={styles.toastBody}>
              <p className={styles.toastTitle}>{TITLES[toast.type]}</p>
              <p className={styles.toastText}>{toast.message}</p>
            </div>
            <button
              type="button"
              className={styles.toastClose}
              aria-label="Tutup notifikasi"
              onClick={() => dismiss(toast.id)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
            <span className={styles.toastMark} aria-hidden="true" />
          </div>
        ))}
      </div>
      {dialog && (
        <div
          className={styles.dialogBackdrop}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget)
              closeDialog(dialog.kind === "confirm" ? false : null);
          }}
        >
          <div
            className={styles.dialog}
            role="alertdialog"
            aria-modal="true"
            aria-label={dialog.kind === "confirm" ? "Konfirmasi" : "Isi data"}
          >
            <p className={styles.dialogEyebrow}>
              <span className={styles.dialogDot} aria-hidden="true" />
              Ulemika
            </p>
            <p className={styles.dialogMessage}>{dialog.message}</p>
            {dialog.kind === "prompt" && (
              <input
                ref={dialogInputRef}
                className={styles.dialogInput}
                value={promptValue}
                onChange={(e) => setPromptValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") closeDialog(promptValue);
                }}
                aria-label={dialog.message}
              />
            )}
            <div className={styles.dialogActions}>
              <button
                type="button"
                className={styles.dialogCancel}
                onClick={() => closeDialog(dialog.kind === "confirm" ? false : null)}
              >
                Batal
              </button>
              <button
                type="button"
                ref={dialogConfirmRef}
                className={`${styles.dialogConfirm} ${dialog.kind === "confirm" && dialog.danger ? styles.dialogDanger : ""}`}
                onClick={() =>
                  closeDialog(dialog.kind === "confirm" ? true : promptValue)
                }
              >
                {dialog.kind === "confirm" ? dialog.confirmLabel : "Simpan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}

/**
 * API toast untuk komponen. toastNode dipertahankan null agar
 * pemanggil lama tidak berubah; render dilakukan provider global
 * di pojok kanan atas.
 */
export function useToast() {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast harus berada di dalam ToastProvider");
  return { ...api, toastNode: null };
}
