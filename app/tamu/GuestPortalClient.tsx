"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import BrandLogo from "@/components/BrandLogo";
import SharePanel from "../admin/guests/[slug]/SharePanel";
import { cleanPortalSlug, mainOriginFromOrigin } from "@/lib/guest-portal";
import "../admin/admin.css";

const noopSubscribe = () => () => {};

interface PortalStatus {
  authenticated: boolean;
  pinConfigured: boolean;
  slug: string;
  coupleNames: string;
  templateVersion: string | null;
  entitlementType: string | null;
  religion: string | null;
}

export default function GuestPortalClient({
  initialSlug,
}: {
  initialSlug: string;
}) {
  const [slug, setSlug] = useState(initialSlug);
  const [slugInput, setSlugInput] = useState(initialSlug);
  const [status, setStatus] = useState<PortalStatus | null>(null);
  const [loading, setLoading] = useState(Boolean(initialSlug));
  const [loadError, setLoadError] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [pinError, setPinError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const publicOrigin = useSyncExternalStore(
    noopSubscribe,
    () => mainOriginFromOrigin(window.location.origin),
    () => "https://nimantra.vercel.app"
  );

  useEffect(() => {
    if (!slug) return;
    let active = true;
    fetch(`/api/tamu/auth?id=${encodeURIComponent(slug)}`, {
      credentials: "same-origin",
    })
      .then(async (response) => {
        const payload = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(payload?.error || "Undangan tidak ditemukan");
        }
        return payload as PortalStatus;
      })
      .then((payload) => {
        if (!active) return;
        setLoadError("");
        setStatus(payload);
      })
      .catch((err) => {
        if (!active) return;
        setStatus(null);
        setLoadError(
          err instanceof Error ? err.message : "Gagal memuat portal undangan"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  async function handleVerifyPin(e: React.FormEvent) {
    e.preventDefault();
    const targetSlug = slug || cleanPortalSlug(slugInput);
    if (!targetSlug) {
      setPinError("Masukkan ID/slug undangan terlebih dahulu.");
      return;
    }
    const cleanPin = pin.replace(/\D/g, "");
    if (cleanPin.length !== 6) {
      setPinError("Masukkan 6 digit angka PIN (format DDMMYY tanggal nikah).");
      return;
    }
    setPinError("");
    setVerifying(true);
    try {
      const response = await fetch("/api/tamu/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ slug: targetSlug, pin: cleanPin }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error || "PIN tidak valid");
      }
      setSlug(targetSlug);
      setPin("");
      setStatus({
        authenticated: true,
        pinConfigured: true,
        slug: payload.slug,
        coupleNames: payload.coupleNames,
        templateVersion: payload.templateVersion,
        entitlementType: payload.entitlementType,
        religion: payload.religion,
      });
    } catch (err) {
      setPinError(err instanceof Error ? err.message : "Gagal memverifikasi PIN");
    } finally {
      setVerifying(false);
    }
  }

  async function handleLogout() {
    if (!slug) return;
    await fetch(`/api/tamu/auth?id=${encodeURIComponent(slug)}`, {
      method: "DELETE",
      credentials: "same-origin",
    }).catch(() => {});
    setStatus((prev) => (prev ? { ...prev, authenticated: false } : null));
  }

  const invitationHref = status?.slug
    ? `${publicOrigin}/${status.slug}/${status.templateVersion || "v1"}`
    : "";

  return (
    <div
      className="admin-body"
      style={{
        minHeight: "100vh",
        padding: "24px 16px 56px",
        background: "#f8fafc",
      }}
    >
      <main style={{ maxWidth: "780px", margin: "0 auto" }}>
        <header
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            marginBottom: "20px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <BrandLogo tone="berwarna" height={42} />
            <div>
              <h1 className="admin-h1" style={{ fontSize: "1.15rem" }}>
                Portal Pengantin — Kirim Tamu
              </h1>
              <p className="admin-p" style={{ marginTop: 2, fontSize: "0.8rem" }}>
                {status?.coupleNames
                  ? `Undangan ${status.coupleNames} (/${status.slug})`
                  : "Kelola daftar tamu & pesan WhatsApp tanpa perlu login akun."}
              </p>
            </div>
          </div>
          {status?.authenticated && (
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {invitationHref && (
                <a
                  href={invitationHref}
                  target="_blank"
                  rel="noreferrer"
                  className="admin-btn admin-btn-ghost"
                >
                  Lihat Undangan
                </a>
              )}
              <button
                type="button"
                className="admin-btn admin-btn-ghost"
                onClick={handleLogout}
              >
                Kunci Sesi
              </button>
            </div>
          )}
        </header>

        {loading ? (
          <div className="admin-card" role="status" aria-label="Memuat portal tamu">
            <div className="admin-skeleton h-6 w-48 mb-3" />
            <div className="admin-skeleton h-4 w-full mb-2" />
            <div className="admin-skeleton h-10 w-40" />
          </div>
        ) : loadError ? (
          <section className="admin-card">
            <h2 className="admin-h2">Undangan Tidak Ditemukan</h2>
            <p className="admin-p" style={{ marginTop: 8 }}>
              {loadError}
            </p>
            <p className="admin-helper" style={{ marginTop: 8 }}>
              Pastikan tautan memuat parameter <code>?id=nama-undangan</code>{" "}
              yang benar atau hubungi admin/vendor pembuat undangan Anda.
            </p>
          </section>
        ) : !status?.authenticated ? (
          <section
            className="admin-card"
            style={{ maxWidth: "460px", margin: "24px auto 0" }}
          >
            <h2 className="admin-h2">
              {status?.coupleNames
                ? `Masuk ke Daftar Tamu ${status.coupleNames}`
                : "Masuk ke Portal Pengantin"}
            </h2>
            <p className="admin-p" style={{ marginTop: 6 }}>
              Masukkan <strong>6 digit PIN tanggal pernikahan</strong> (format{" "}
              <code>DDMMYY</code>, contoh: nikah{" "}
              <strong>17 April 2027</strong> → PIN <code>170427</code>).
            </p>

            {status && !status.pinConfigured ? (
              <div className="admin-alert error" role="alert" style={{ marginTop: 14 }}>
                Tanggal Acara undangan ini belum diatur di halaman Admin sehingga
                PIN portal belum aktif. Hubungi admin/vendor Anda untuk mengisi
                Tanggal Acara terlebih dahulu.
              </div>
            ) : (
              <form
                onSubmit={handleVerifyPin}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "14px",
                  marginTop: "16px",
                }}
              >
                {!slug && (
                  <div className="admin-form-group" style={{ marginBottom: 0 }}>
                    <label className="admin-label" htmlFor="portal-slug-input">
                      ID / Slug Undangan
                    </label>
                    <input
                      id="portal-slug-input"
                      type="text"
                      className="admin-input"
                      placeholder="contoh: raymond-lusi"
                      autoComplete="off"
                      spellCheck={false}
                      value={slugInput}
                      onChange={(e) => setSlugInput(e.target.value)}
                    />
                  </div>
                )}

                <div className="admin-form-group" style={{ marginBottom: 0 }}>
                  <label className="admin-label" htmlFor="portal-pin-input">
                    PIN 6 Digit (Tanggal Nikah DDMMYY)
                  </label>
                  <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    <input
                      id="portal-pin-input"
                      type={showPin ? "text" : "password"}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      placeholder="contoh: 170427"
                      className="admin-input"
                      style={{
                        letterSpacing: "0.28em",
                        fontSize: "1.1rem",
                        fontWeight: 600,
                        textAlign: "center",
                      }}
                      value={pin}
                      onChange={(e) => {
                        setPin(e.target.value.replace(/\D/g, "").slice(0, 6));
                        if (pinError) setPinError("");
                      }}
                    />
                    <button
                      type="button"
                      className="admin-btn admin-btn-ghost"
                      style={{ whiteSpace: "nowrap" }}
                      onClick={() => setShowPin((v) => !v)}
                    >
                      {showPin ? "Tutup" : "Lihat"}
                    </button>
                  </div>
                </div>

                {pinError && (
                  <p className="admin-form-warning" role="alert" style={{ margin: 0 }}>
                    {pinError}
                  </p>
                )}

                <button
                  type="submit"
                  className="admin-btn admin-btn-primary"
                  disabled={verifying || pin.length !== 6}
                  style={{ width: "100%", justifyContent: "center" }}
                >
                  {verifying ? "Memeriksa PIN…" : "Buka Daftar Tamu"}
                </button>
              </form>
            )}
          </section>
        ) : (
          <SharePanel
            key={status.slug}
            slug={status.slug}
            templateVersion={status.templateVersion}
            coupleNames={status.coupleNames}
            entitlementType={status.entitlementType}
            religion={status.religion}
            apiEndpoint="/api/tamu/share"
            useAuthToken={false}
            linkOrigin={publicOrigin}
            onUnauthorized={() =>
              setStatus((prev) => (prev ? { ...prev, authenticated: false } : null))
            }
            member
          />
        )}
      </main>
    </div>
  );
}
