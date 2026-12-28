"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { adminFetch } from "@/lib/admin-client";
import { useToast } from "../Toast";

type NotificationItem = {
  id: string;
  kind: string;
  severity: "info" | "warning" | "critical";
  title: string;
  body: string;
  href: string;
  readAt: string | null;
  createdAt: string;
};

const SEVERITY_COLOR: Record<NotificationItem["severity"], string> = {
  info: "#2563eb",
  warning: "#d97706",
  critical: "#dc2626",
};

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

/**
 * Lonceng notifikasi in-app di topbar dashboard. Notifikasi hanya
 * tersimpan di aplikasi ini — tidak ada email/WhatsApp yang dikirim.
 * Bila SQL Tahap 7 belum dijalankan, lonceng tidak ditampilkan
 * (schemaMissing) agar dashboard lama tidak berubah.
 */
export default function NotificationBell() {
  const pathname = usePathname() || "";
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const { showToast } = useToast();
  useEffect(() => { if (error) showToast("error", error); }, [error, showToast]);
  const wrapRef = useRef<HTMLDivElement>(null);
  const bellBtnRef = useRef<HTMLButtonElement>(null);

  const load = useCallback(async () => {
    try {
      const payload = await adminFetch<{
        notifications: NotificationItem[];
        unreadCount: number;
        schemaMissing: boolean;
      }>("/api/account/notifications");
      setItems(payload.notifications || []);
      setUnread(payload.unreadCount || 0);
      setSchemaMissing(Boolean(payload.schemaMissing));
      setError("");
    } catch {
      // Lonceng gagal memuat tidak boleh merusak dashboard.
      setSchemaMissing(true);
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

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setOpen(false); bellBtnRef.current?.focus(); }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function markRead(body: { ids: string[] } | { all: true }) {
    try {
      await adminFetch("/api/account/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menandai dibaca");
    }
  }

  if (schemaMissing) return null;

  return (
    <div ref={wrapRef} style={{ position: "relative" }}>
      <button
        ref={bellBtnRef}
        type="button"
        className="admin-btn-icon"
        style={{ width: 44, height: 44, position: "relative" }}
        aria-label={
          unread > 0 ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"
        }
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unread > 0 && (
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              top: 4,
              right: 4,
              minWidth: 18,
              height: 18,
              padding: "0 5px",
              borderRadius: 999,
              background: "#dc2626",
              color: "#fff",
              fontSize: 11,
              fontWeight: 700,
              lineHeight: "18px",
              textAlign: "center",
            }}
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Daftar notifikasi"
          className="member-notif-panel"
          style={{
            position: "absolute",
            right: 0,
            top: 52,
            width: "min(360px, calc(100vw - 24px))",
            maxHeight: "min(520px, calc(100vh - 96px))",
            overflowY: "auto",
            background: "#fff",
            border: "1px solid var(--color-admin-border, #e2e8f0)",
            borderRadius: 16,
            boxShadow: "0 24px 48px rgba(15, 23, 42, 0.18)",
            zIndex: 60,
            padding: 12,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 8,
              marginBottom: 8,
            }}
          >
            <strong>Notifikasi</strong>
            {unread > 0 && (
              <button
                type="button"
                className="admin-btn admin-btn-ghost"
                style={{ minHeight: 44 }}
                onClick={() => void markRead({ all: true })}
              >
                Tandai semua dibaca
              </button>
            )}
          </div>
          <p className="admin-p" style={{ fontSize: 12, marginBottom: 8 }}>
            Pengingat trial, kredit, dan masa aktif hanya tampil di sini;
            tidak dikirim lewat email/WhatsApp.
          </p>
          {error && (
            <p className="admin-p" role="alert" style={{ color: "#dc2626" }}>
              {error}
            </p>
          )}
          {items.length === 0 ? (
            <p className="admin-p">Belum ada notifikasi.</p>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                style={{
                  display: "flex",
                  gap: 10,
                  padding: "10px 8px",
                  borderTop: "1px solid var(--color-admin-border, #e2e8f0)",
                  opacity: item.readAt ? 0.72 : 1,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: 999,
                    marginTop: 6,
                    flexShrink: 0,
                    background: item.readAt
                      ? "#cbd5e1"
                      : SEVERITY_COLOR[item.severity],
                  }}
                />
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <strong style={{ fontSize: 14 }}>{item.title}</strong>
                    <span className="admin-p" style={{ fontSize: 12 }}>
                      {formatDate(item.createdAt)}
                    </span>
                  </div>
                  <p className="admin-p" style={{ fontSize: 13, marginTop: 2 }}>
                    {item.body}
                  </p>
                  <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                    <Link
                      href={(() => { const href = item.href || "/dashboard"; return pathname.startsWith("/admin") && href.startsWith("/dashboard") ? href.replace("/dashboard", "/admin") : href; })()}
                      className="admin-btn admin-btn-ghost"
                      style={{ minHeight: 44 }}
                      onClick={() => {
                        setOpen(false);
                        if (!item.readAt) void markRead({ ids: [item.id] });
                      }}
                    >
                      Buka
                    </Link>
                    {!item.readAt && (
                      <button
                        type="button"
                        className="admin-btn admin-btn-ghost"
                        style={{ minHeight: 44 }}
                        onClick={() => void markRead({ ids: [item.id] })}
                      >
                        Tandai dibaca
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
