"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  destinationForAccount,
  intentFromLocation,
  provisionAccount,
  submitOnboarding,
  type ClientAccount,
} from "@/lib/account-client";
import { intentLabel, type SignupIntent } from "@/lib/onboarding";
import { VENDOR_PLANS, type VendorPlanCode } from "@/lib/plans";
import { supabase } from "@/lib/supabase";
import { useToast } from "../Toast";
import "../admin/admin.css";
import BrandLogo from "@/components/BrandLogo";

function formatRupiah(value: number): string {
  return `Rp ${value.toLocaleString("id-ID")}`;
}

const VENDOR_CHOICE_DETAIL: Record<VendorPlanCode, string> = {
  starter: "5 kredit · tema Tanpa Foto + Favorit · 2 seat tim · storage 2 GB",
  bronze: "15 kredit · tema Tanpa Foto + Favorit · 5 seat tim · storage 5 GB",
  silver: "30 kredit · semua 22 tema (termasuk Premium) · white-label · 10 seat · 10 GB",
  gold: "50 kredit · semua 22 tema (termasuk Premium) · white-label · 20 seat · 20 GB",
};

export default function OnboardingPage() {
  const router = useRouter();
  const [account, setAccount] = useState<ClientAccount | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [serviceCity, setServiceCity] = useState("");
  const [intent, setIntent] = useState<SignupIntent>("starter");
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
          router.replace("/login?intent=starter");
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

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const updated = await submitOnboarding({
        accountKind: "vendor",
        displayName,
        whatsapp,
        businessName,
        serviceCity,
        intent,
      });
      showToast("success", "Profil vendor tersimpan. Silakan lanjutkan pembayaran kredit.");
      router.replace(destinationForAccount(updated));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal menyimpan onboarding";
      setError(message);
      showToast("error", message);
      setSubmitting(false);
    }
  };

  const choices = Object.values(VENDOR_PLANS).map((plan) => ({
    value: plan.code as SignupIntent,
    title: `${plan.name} — ${formatRupiah(plan.priceIdr)} sekali bayar`,
    detail: VENDOR_CHOICE_DETAIL[plan.code],
  }));

  return (
    <div className="admin-body admin-login-shell">
      {toastNode}
      <div className="admin-login-card-wrap animate-fade-in" style={{ maxWidth: 640 }}>
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-emerald-500 to-emerald-700 text-white text-2xl font-bold rounded-2xl shadow-lg mb-4">
            <BrandLogo variant="mark" tone="putih" height={44} alt="" />
          </div>
          <h1 className="admin-h1">Pendaftaran Akun Vendor Ulemika</h1>
          <p className="admin-p">
            {account
              ? `Masuk sebagai ${account.email}. Lengkapi profil usaha dan pilih plan kredit vendor untuk mulai.`
              : "Lengkapi profil usaha dan pilih plan kredit vendor untuk mulai."}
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

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-600">
                Pendaftaran mandiri khusus untuk{" "}
                <strong>Vendor / Wedding Organizer (Self-Serve)</strong>. Untuk
                pemesanan undangan pernikahan pribadi, silakan{" "}
                <Link href="/contact-us" className="underline font-semibold text-blue-700">
                  konsultasi lewat form / WhatsApp tim kami
                </Link>
                .
              </div>

              <div className="admin-form-group">
                <label className="admin-label" htmlFor="displayName">Nama penanggung jawab</label>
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
                  Gunakan nomor WhatsApp seluler aktif untuk koordinasi akun dan konfirmasi pembayaran kredit.
                </p>
              </div>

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

              <fieldset className="admin-form-group">
                <legend className="admin-label">Pilih Plan Kredit Vendor</legend>
                <div className="grid grid-cols-1 gap-3">
                  {choices.map((choice) => (
                    <label
                      key={choice.value}
                      className="admin-card"
                      style={{
                        cursor: "pointer",
                        borderColor: intent === choice.value ? "#0156fc" : undefined,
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
                <p className="text-sm text-slate-500">
                  {intentLabel(intent)} diaktifkan setelah pembayaran kredit terkonfirmasi.
                </p>
              </fieldset>

              <button
                type="submit"
                className="admin-btn admin-btn-primary w-full h-11 admin-login-submit"
                disabled={submitting}
              >
                {submitting ? "Menyimpan…" : "Selesai, lanjut ke dashboard vendor"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
