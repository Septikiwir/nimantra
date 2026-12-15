"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function SettingsPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [lastSignIn, setLastSignIn] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setEmail(data.user?.email || "");
      setLastSignIn(data.user?.last_sign_in_at || "");
    });
  }, []);

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (password.length < 8) { setNotice({ type: "error", text: "Password baru minimal 8 karakter." }); return; }
    if (password !== confirm) { setNotice({ type: "error", text: "Konfirmasi password tidak sama." }); return; }
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (error) setNotice({ type: "error", text: `Gagal mengganti password: ${error.message}` });
    else { setPassword(""); setConfirm(""); setNotice({ type: "success", text: "Password berhasil diganti." }); }
  }

  async function logout() {
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="animate-fade-in" style={{ maxWidth: 760 }}>
      <header className="admin-page-head">
        <div>
          <h1 className="admin-h1">Pengaturan</h1>
          <p className="admin-p">Akun admin yang sedang login dan keamanan sesi.</p>
        </div>
      </header>

      {notice && <div className={`admin-alert ${notice.type}`} role="status">{notice.text}</div>}

      <section className="admin-card admin-section-card">
        <h2 className="admin-h2">Akun Login</h2>
        <dl className="admin-dl">
          <div><dt>Email</dt><dd>{email || "Memuat…"}</dd></div>
          <div><dt>Login Terakhir</dt><dd>{lastSignIn ? new Date(lastSignIn).toLocaleString("id-ID") : "—"}</dd></div>
          <div><dt>Peran</dt><dd>Administrator Nimantra</dd></div>
        </dl>
        <button className="admin-btn admin-btn-ghost" onClick={logout}>Keluar dari Admin</button>
      </section>

      <section className="admin-card admin-section-card">
        <h2 className="admin-h2">Ganti Password</h2>
        <p className="admin-p" style={{ marginBottom: "1rem" }}>Password diganti langsung melalui Supabase Auth untuk akun di atas.</p>
        <form onSubmit={changePassword} className="admin-form-stack">
          <label className="admin-field"><span>Password Baru</span>
            <input type="password" className="admin-input" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
          <label className="admin-field"><span>Ulangi Password Baru</span>
            <input type="password" className="admin-input" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          </label>
          <div><button className="admin-btn admin-btn-primary" disabled={saving}>{saving ? "Menyimpan…" : "Simpan Password"}</button></div>
        </form>
      </section>
    </div>
  );
}
