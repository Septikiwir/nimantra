"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  destinationForAccount,
  intentFromLocation,
  provisionAccount,
  submitOnboarding,
  type ClientAccount,
} from "@/lib/account-client";
import {
  intentAccountKind,
  intentLabel,
  type SignupIntent,
} from "@/lib/onboarding";
import { PERSONAL_PACKAGES, VENDOR_PLANS } from "@/lib/plans";
import { supabase } from "@/lib/supabase";
import { useToast } from "../Toast";
import "../admin/admin.css";
import BrandLogo from "@/components/BrandLogo";

type AccountKind = "personal" | "vendor";

function formatRupiah(value: number): string {
  return `Rp ${value.toLocaleString("id-ID")}`;
}

export default function OnboardingPage() {
  const router = useRouter();
  const [account, setAccount] = useState<ClientAccount | null>(null);
  const [kind, setKind] = useState<AccountKind>("personal");
  const [displayName, setDisplayName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [serviceCity, setServiceCity] = useState("");
  const [intent, setIntent] = useState<SignupIntent>("trial");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const { showToast, toastNode } = useToast();

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session) {
          router.replace("/login?intent=trial");
          return;
        }
        const provisioned = await provisionAccount();
        if (!active) return;
        if (
          provisioned.role !== "member" ||
          provisioned.status !== "pending_onboarding"
        ) {
          router.replace(destinationForAccount(provisioned));
          return;
        }
        const urlIntent = intentFromLocation();
        setAccount(provisioned);
        setDisplayName(provisioned.displayName || "");
        if (urlIntent) {
          setIntent(urlIntent);
          const suggested = intentAccountKind(urlIntent);
          if (suggested) setKind(suggested);
        }
      } catch (err) {
        if (active) {
          const message = err instanceof Error ? err.message : "Gagal memuat akun";
          setError(message);
          showToast("error", message);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  const chooseKind = (next: AccountKind) => {
    setKind(next);
    if (intent !== "trial" && intentAccountKind(intent) !== next) {
      setIntent("trial");
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const updated = await submitOnboarding({
        accountKind: kind,
        displayName,
        whatsapp,
        businessName,
        serviceCity,
        intent,
      });
      showToast("success", "Profil tersimpan. Selamat datang di Ulemika.");
      router.replace(destinationForAccount(updated));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal menyimpan onboarding";
      setError(message);
      showToast("error", message);
      setSubmitting(false);
    }
  };

  const choices: { value: SignupIntent; title: string; detail: string }[] =
    kind === "personal"
      ? [
          {
            value: "trial",
            title: "Mulai Trial Gratis",
            detail: "1 undangan, aktif 7 hari, galeri 10 foto, tanpa video, musik, dan nama tamu, RSVP & ucapan belum bisa dikirim; amplop digital yang kamu isi sudah aktif.",
          },
          ...Object.values(PERSONAL_PACKAGES).map((pkg) => ({
            value: pkg.code as SignupIntent,
            title: pkg.name,
            detail: `${formatRupiah(pkg.priceIdr)} sekali bayar · aktif ${pkg.activeMonths} bulan`,
          })),
        ]
      : [
          {
            value: "trial",
            title: "Mulai Trial Gratis",
            detail: "1 undangan, aktif 7 hari, galeri 10 foto, tanpa video, musik, dan nama tamu, RSVP & ucapan belum bisa dikirim; amplop digital yang kamu isi sudah aktif.",
          },
          ...Object.values(VENDOR_PLANS).map((plan) => ({
            value: plan.code as SignupIntent,
            title: `Kredit ${plan.name}`,
            detail: `${formatRupiah(plan.priceIdr)} sekali bayar · ${plan.credits} kredit undangan berlaku 12 bulan`,
          })),
        ];

  return (
    <div className="admin-body admin-login-shell">
      {toastNode}
      <div className="admin-login-card-wrap animate-fade-in" style={{ maxWidth: 640 }}>
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-emerald-500 to-emerald-700 text-white text-2xl font-bold rounded-2xl shadow-lg mb-4">
            <BrandLogo variant="mark" tone="putih" height={44} alt="" />
          </div>
          <h1 className="admin-h1">Selamat datang di Ulemika</h1>
          <p className="admin-p">
            {account
              ? `Masuk sebagai ${account.email}. Lengkapi profil singkat ini untuk mulai.`
              : "Lengkapi profil singkat ini untuk mulai."}
          </p>
        </div>

        <div className="admin-card">
          {loading ? (
            <div className="text-center py-8">
              <span
                className="inline-block w-8 h-8 border-2 border-emerald-600/30 border-t-emerald-600 rounded-full animate-spin"
                role="status"
                aria-label="Memuat akun"
              />
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="admin-login-form">
              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-100 text-red-600 text-sm font-medium" role="alert">
                  {error}
                </div>
              )}

              <fieldset className="admin-form-group">
                <legend className="admin-label">Undangan ini untuk siapa?</legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(
                    [
                      ["personal", "Untuk pernikahan saya", "Akun pribadi, paket per undangan"],
                      ["vendor", "Untuk klien saya", "Akun vendor/WO, plan berkuota"],
                    ] as [AccountKind, string, string][]
                  ).map(([value, title, detail]) => (
                    <label
                      key={value}
                      className="admin-card"
                      style={{
                        cursor: "pointer",
                        borderColor: kind === value ? "#059669" : undefined,
                        borderWidth: kind === value ? 2 : undefined,
                      }}
                    >
                      <input
                        type="radio"
                        name="accountKind"
                        value={value}
                        checked={kind === value}
                        onChange={() => chooseKind(value)}
                      />{" "}
                      <strong>{title}</strong>
                      <span className="block text-sm text-slate-500 mt-1">{detail}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="admin-form-group">
                <label className="admin-label" htmlFor="displayName">Nama tampilan</label>
                <input
                  id="displayName"
                  className="admin-input"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                />
              </div>

              <div className="admin-form-group">
                <label className="admin-label" htmlFor="whatsapp">Nomor WhatsApp</label>
                <input
                  id="whatsapp"
                  className="admin-input"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="08xxxxxxxxxx"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  required
                  aria-describedby="whatsapp-help"
                />
                <p id="whatsapp-help" className="text-sm text-slate-500" style={{ marginTop: 6 }}>
                  {intent === "trial"
                    ? "Satu nomor WhatsApp hanya bisa dipakai satu kali trial, lintas akun pribadi dan vendor. Kami tidak mengirim kode OTP: nomor dicatat sebagai klaim unik saat undangan trial dibuat, jadi gunakan nomor milikmu sendiri dan periksa kembali ketikannya."
                    : "Nomor ini untuk kontak layanan. Membeli paket/plan berbayar tidak wajib klaim nomor; klaim satu nomor satu trial hanya berlaku bila nanti kamu mengambil trial."}
                </p>
              </div>

              {kind === "vendor" && (
                <>
                  <div className="admin-form-group">
                    <label className="admin-label" htmlFor="businessName">Nama usaha / WO</label>
                    <input
                      id="businessName"
                      className="admin-input"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="admin-form-group">
                    <label className="admin-label" htmlFor="serviceCity">Kota layanan</label>
                    <input
                      id="serviceCity"
                      className="admin-input"
                      value={serviceCity}
                      onChange={(e) => setServiceCity(e.target.value)}
                      required
                    />
                  </div>
                </>
              )}

              <fieldset className="admin-form-group">
                <legend className="admin-label">Mulai dengan</legend>
                <div className="grid grid-cols-1 gap-3">
                  {choices.map((choice) => (
                    <label
                      key={choice.value}
                      className="admin-card"
                      style={{
                        cursor: "pointer",
                        borderColor: intent === choice.value ? "#059669" : undefined,
                        borderWidth: intent === choice.value ? 2 : undefined,
                      }}
                    >
                      <input
                        type="radio"
                        name="intent"
                        value={choice.value}
                        checked={intent === choice.value}
                        onChange={() => setIntent(choice.value)}
                      />{" "}
                      <strong>{choice.title}</strong>
                      <span className="block text-sm text-slate-500 mt-1">{choice.detail}</span>
                    </label>
                  ))}
                </div>
                {intent !== "trial" && (
                  <p className="text-sm text-slate-500">
                    {intentLabel(intent)} diaktifkan setelah pembayaran dikonfirmasi
                    admin. Kamu tetap bisa memakai trial sambil menunggu bila memilih
                    trial di atas.
                  </p>
                )}
              </fieldset>

              <button
                type="submit"
                className="admin-btn admin-btn-primary w-full h-11 admin-login-submit"
                disabled={submitting}
              >
                {submitting ? "Menyimpan…" : "Selesai, masuk dashboard"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
