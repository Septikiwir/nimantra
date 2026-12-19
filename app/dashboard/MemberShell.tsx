"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ClientAccount } from "@/lib/account-client";
import NotificationBell from "../admin/NotificationBell";
import { planDisplayName } from "@/lib/member-plan-display";
import WorkspaceChrome from "../admin/WorkspaceChrome";
import styles from "./member.module.css";

export type MemberCredit = {
  available: number;
  nextExpiryAt: string | null;
} | null;

const ICONS = {
  home: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/></svg>
  ),
  invitations: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>
  ),
  guests: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>
  ),
  analytics: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 20V10"/><path d="M12 20V4"/><path d="M6 20v-6"/></svg>
  ),
  package: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 8v13H3V8"/><path d="M1 3h22v5H1z"/><path d="M10 12h4"/></svg>
  ),
  branding: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18M3.5 9h17M3.5 15h17"/></svg>
  ),
  team: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>
  ),
  settings: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
  ),
  plus: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
  ),
  logout: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/></svg>
  ),
  panel: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg>
  ),
  menu: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
  ),
};

function pageTitle(pathname: string, isVendor: boolean): { title: string; crumb: string } {
  if (pathname === "/dashboard") return { title: "Beranda", crumb: "Ringkasan undangan dan akunmu" };
  if (pathname.startsWith("/dashboard/new")) return { title: "Buat Undangan", crumb: "Undangan Saya / Buat Baru" };
  if (pathname.startsWith("/dashboard/edit")) return { title: "Ubah Undangan", crumb: "Undangan Saya / Ubah" };
  if (pathname.startsWith("/dashboard/guests")) return { title: "Tamu & Ucapan", crumb: "RSVP, ucapan, dan share terpersonalisasi" };
  if (pathname.startsWith("/dashboard/analytics")) return { title: "Analitik", crumb: "RSVP dan ucapan per undangan" };
  if (pathname.startsWith("/dashboard/paket")) return { title: "Paket Saya", crumb: "Paket pribadi dan checkout" };
  if (pathname.startsWith("/dashboard/kredit")) return { title: "Kredit Saya", crumb: "Saldo kredit dan top up vendor" };
  if (pathname.startsWith("/dashboard/branding")) return isVendor
    ? { title: "Branding & Storage", crumb: "Profil brand dan pemakaian storage" }
    : { title: "Storage Saya", crumb: "Pemakaian storage akunmu" };
  if (pathname.startsWith("/dashboard/tim")) return { title: "Tim", crumb: "Staf dan seat workspace vendor" };
  if (pathname.startsWith("/dashboard/settings")) return { title: "Pengaturan", crumb: "Profil dan keamanan akun" };
  return { title: "Dashboard", crumb: "" };
}

function formatDateWib(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
}

export default function MemberShell({
  account,
  credit,
  email,
  onLogout,
  children,
}: {
  account: ClientAccount;
  credit: MemberCredit;
  email: string;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  const pathname = usePathname() || "/dashboard";
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(
    () =>
      typeof window !== "undefined" &&
      window.localStorage.getItem("nimantra-member-sidebar") === "collapsed"
  );

  const toggleSidebar = React.useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          "nimantra-member-sidebar",
          next ? "collapsed" : "expanded"
        );
      } catch {
        // Penyimpanan tidak tersedia; toggle tetap berlaku sesi ini.
      }
      return next;
    });
  }, []);
  const [bannerDismissed, setBannerDismissed] = React.useState(false);
  const [now] = React.useState(() => Date.now());
  const isVendor = account.accountKind === "vendor";
  const { title, crumb } = pageTitle(pathname, isVendor);
  const isFormPage =
    pathname.startsWith("/dashboard/new") || pathname.startsWith("/dashboard/edit");

  const sheetRef = React.useRef<HTMLDivElement | null>(null);
  const menuButtonRef = React.useRef<HTMLButtonElement | null>(null);

  React.useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSheetOpen(false);
    };
    window.addEventListener("keydown", onKey);
    sheetRef.current
      ?.querySelector<HTMLElement>("a[href], button")
      ?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      menuButtonRef.current?.focus();
    };
  }, [sheetOpen]);

  const navItems = [
    { name: "Beranda", href: "/dashboard", icon: ICONS.home, exact: true },
    { name: "Undangan Saya", href: "/dashboard#undangan", icon: ICONS.invitations, exact: false },
    { name: "Analitik", href: "/dashboard/analytics", icon: ICONS.analytics, exact: false },
    ...(isVendor
      ? [
          { name: "Kredit Saya", href: "/dashboard/kredit", icon: ICONS.package, exact: false },
          { name: "Branding & Storage", href: "/dashboard/branding", icon: ICONS.branding, exact: false },
          { name: "Tim", href: "/dashboard/tim", icon: ICONS.team, exact: false },
        ]
      : [
          { name: "Paket Saya", href: "/dashboard/paket", icon: ICONS.package, exact: false },
          { name: "Storage Saya", href: "/dashboard/branding", icon: ICONS.branding, exact: false },
        ]),
    { name: "Pengaturan", href: "/dashboard/settings", icon: ICONS.settings, exact: false },
  ];

  const isActive = (item: (typeof navItems)[number]) => {
    const base = item.href.split("#")[0];
    if (item.exact) return pathname === base;
    if (base === "/dashboard") return false;
    return pathname.startsWith(base);
  };

  // Kartu status akun persisten di sidebar (Tahap A §3.1).
  const status = (() => {
    if (account.status === "pending_payment") {
      return {
        eyebrow: "Menunggu pembayaran",
        title: isVendor ? "Plan vendor belum aktif" : "Paket belum aktif",
        text: "Selesaikan pembayaran atau tunggu konfirmasi admin agar hak paket/kredit terbuka.",
        actionLabel: isVendor ? "Lihat Kredit" : "Lihat Paket",
        actionHref: isVendor ? "/dashboard/kredit" : "/dashboard/paket",
        warn: false,
      };
    }
    if (isVendor && credit) {
      const empty = credit.available <= 0;
      return {
        eyebrow: "Saldo kredit",
        title: `${credit.available} kredit`,
        text: empty
          ? "Kredit habis. Undangan lama tetap hidup; top up untuk membuat undangan klien baru."
          : credit.nextExpiryAt
            ? `Lot terdekat kedaluwarsa ${formatDateWib(credit.nextExpiryAt)}. Satu undangan klien memakai 1 kredit.`
            : "Satu undangan klien memakai 1 kredit.",
        actionLabel: "Top Up Kredit",
        actionHref: "/dashboard/kredit",
        warn: empty,
      };
    }
    if (account.trialState === "available") {
      return {
        eyebrow: "Trial gratis",
        title: "1 undangan, 7 hari",
        text: "Klaim trial untuk mencoba undangan lengkap sebelum upgrade.",
        actionLabel: "Klaim & Buat",
        actionHref: "/dashboard/new",
        warn: false,
      };
    }
    if (account.currentPlanCode) {
      return {
        eyebrow: isVendor ? "Paket Vendor" : "Paket Saya",
        title: planDisplayName(account.currentPlanCode),
        text: account.planExpiresAt
          ? `Masa aktif sampai ${formatDateWib(account.planExpiresAt)}.`
          : "Paket aktif. Kelola undanganmu dari Beranda.",
        actionLabel: isVendor ? "Lihat Kredit" : "Lihat Paket",
        actionHref: isVendor ? "/dashboard/kredit" : "/dashboard/paket",
        warn: false,
      };
    }
    return {
      eyebrow: "Akun " + (isVendor ? "vendor" : "pribadi"),
      title: account.displayName || "Selamat datang",
      text: "Buat undangan pertamamu dan bagikan linknya ke tamu.",
      actionLabel: "Buat Undangan",
      actionHref: "/dashboard/new",
      warn: false,
    };
  })();

  // Satu banner kontekstual berprioritas (Tahap A §3.4).
  const banner = (() => {
    if (bannerDismissed) return null;
    if (isVendor && credit && credit.available <= 0 && account.status !== "pending_payment") {
      return {
        warn: true,
        text: "Kredit vendor habis. Undangan lama tetap hidup sampai masa aktifnya; top up untuk membuat undangan klien baru.",
        actionLabel: "Top Up Kredit",
        actionHref: "/dashboard/kredit",
      };
    }
    if (isVendor && credit && credit.available > 0 && credit.available <= 2) {
      return {
        warn: false,
        text: `Saldo kredit tinggal ${credit.available}. Pertimbangkan top up sebelum menerima klien berikutnya.`,
        actionLabel: "Top Up Kredit",
        actionHref: "/dashboard/kredit",
      };
    }
    if (account.planExpiresAt) {
      const days = Math.ceil(
        (new Date(account.planExpiresAt).getTime() - now) / 86_400_000
      );
      if (days >= 0 && days <= 14) {
        return {
          warn: false,
          text: isVendor
          ? `Masa aktif paket vendor berakhir dalam ${days} hari (${formatDateWib(account.planExpiresAt)}). Periksa saldo dan lot kreditmu.`
          : `Masa aktif paket berakhir dalam ${days} hari (${formatDateWib(account.planExpiresAt)}). Perpanjang agar undangan tetap hidup.`,
          actionLabel: isVendor ? "Lihat Kredit" : "Lihat Paket",
          actionHref: isVendor ? "/dashboard/kredit" : "/dashboard/paket",
        };
      }
    }
    if (account.status === "pending_payment") {
      return {
        warn: false,
        text: "Pembayaranmu sedang menunggu penyelesaian/konfirmasi. Hak paket atau kredit terbuka otomatis setelah lunas.",
        actionLabel: isVendor ? "Lihat Kredit" : "Lihat Paket",
        actionHref: isVendor ? "/dashboard/kredit" : "/dashboard/paket",
      };
    }
    return null;
  })();

  const initial = (account.displayName?.[0] || email?.[0] || "N").toUpperCase();
  const bottomItems = [
    { name: "Beranda", href: "/dashboard", icon: ICONS.home, active: pathname === "/dashboard" },
    {
      name: "Undangan",
      href: "/dashboard#undangan",
      icon: ICONS.invitations,
      active: pathname.startsWith("/dashboard/edit"),
    },
  ];

  return (
    <div className={`${styles.shell} ${collapsed ? styles.shellCollapsed : ""}`}>
      <a href="#konten-member" className={styles.skipLink}>
        Lewati ke konten
      </a>

      {/* Sidebar desktop / rail tablet */}
      <aside className={styles.sidebar} aria-label="Navigasi dashboard">
        <Link href="/dashboard" className={styles.brand} aria-label="Nimantra — Beranda">
          <span className={styles.logoBox} aria-hidden="true">N</span>
          <span className={styles.brandText}>
            <span className={styles.brandName}>Nimantra</span>
            <br />
            <span className={styles.brandKind}>
              {isVendor ? "Dashboard Vendor" : "Dashboard Pribadi"}
            </span>
          </span>
        </Link>

        <nav aria-label="Menu utama">
          <div className={styles.navLabel}>Menu</div>
          {navItems.map((item) => (
            <Link
              key={item.name}
              href={item.href}
              className={`${styles.navLink} ${isActive(item) ? styles.navLinkActive : ""}`}
              aria-current={isActive(item) ? "page" : undefined}
              aria-label={item.name}
              title={item.name}
            >
              {item.icon}
              <span>{item.name}</span>
              {isActive(item) && <span className={styles.navDot} aria-hidden="true" />}
            </Link>
          ))}
          <Link href="/dashboard/new" className={styles.createBtn} aria-label="Buat Undangan">
            {ICONS.plus}
            <span>Buat Undangan</span>
          </Link>
        </nav>

        <div className={`${styles.statusCard} ${status.warn ? styles.statusCardWarn : ""}`}>
          <div className={styles.statusEyebrow}>{status.eyebrow}</div>
          <div className={styles.statusTitle}>{status.title}</div>
          <p className={styles.statusText}>{status.text}</p>
          <Link href={status.actionHref} className={styles.statusAction}>
            {status.actionLabel}
          </Link>
        </div>

        <div className={styles.accountRow}>
          <span className={styles.avatar} aria-hidden="true">{initial}</span>
          <span className={styles.accountMeta}>
            <span className={styles.accountName}>
              {account.displayName || (isVendor ? "Vendor" : "Pengguna")}
            </span>
            <br />
            <span className={styles.accountEmail} title={email}>{email}</span>
          </span>
          <button
            type="button"
            className={styles.logoutBtn}
            onClick={onLogout}
            aria-label="Keluar"
            title="Keluar"
          >
            {ICONS.logout}
          </button>
        </div>
      </aside>

      <div className={styles.main}>
        <header className={styles.topbar}>
          <button
            type="button"
            className={styles.collapseBtn}
            onClick={toggleSidebar}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            title={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
          >
            {ICONS.panel}
          </button>
          <div>
            <div className={styles.pageTitle}>{title}</div>
            {crumb && <div className={styles.pageCrumb}>{crumb}</div>}
          </div>
          <div className={styles.topbarSpacer} />
          {!isFormPage && (
            <Link href="/dashboard/new" className={styles.topbarCreate}>
              {ICONS.plus}
              Buat Undangan
            </Link>
          )}
          <NotificationBell />
          <Link
            href="/dashboard/settings"
            className={styles.topbarAvatar}
            aria-label="Pengaturan akun"
            title={email || "Pengaturan akun"}
          >
            {initial}
          </Link>
        </header>

        <main id="konten-member" className={styles.content} tabIndex={-1}>
          <WorkspaceChrome accountRole={account.role} />
          {banner && (
            <div
              className={`${styles.banner} ${banner.warn ? styles.bannerWarn : ""}`}
              role={banner.warn ? "alert" : "status"}
            >
              <span className={styles.bannerText}>{banner.text}</span>
              <Link href={banner.actionHref} className={styles.bannerAction}>
                {banner.actionLabel}
              </Link>
              <button
                type="button"
                className={styles.bannerClose}
                aria-label="Tutup pemberitahuan"
                onClick={() => setBannerDismissed(true)}
              >
                ×
              </button>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Bottom navigation mobile */}
      {!isFormPage && (
        <nav className={styles.bottomNav} aria-label="Navigasi bawah">
          {bottomItems.map((item) => (
            <Link
              key={item.name}
              href={item.href}
              className={`${styles.bottomItem} ${item.active ? styles.bottomItemActive : ""}`}
              aria-current={item.active ? "page" : undefined}
            >
              {item.icon}
              <span>{item.name}</span>
            </Link>
          ))}
          <Link href="/dashboard/new" className={styles.bottomFab} aria-label="Buat Undangan">
            {ICONS.plus}
          </Link>
          <Link
            href="/dashboard/analytics"
            className={`${styles.bottomItem} ${
              pathname.startsWith("/dashboard/analytics") || pathname.startsWith("/dashboard/guests")
                ? styles.bottomItemActive
                : ""
            }`}
          >
            {ICONS.analytics}
            <span>Analitik</span>
          </Link>
          <button
            type="button"
            ref={menuButtonRef}
            className={styles.bottomItem}
            aria-haspopup="dialog"
            aria-expanded={sheetOpen}
            onClick={() => setSheetOpen(true)}
          >
            {ICONS.menu}
            <span>Menu</span>
          </button>
        </nav>
      )}

      {sheetOpen && (
        <>
          <div className={styles.sheetBackdrop} onClick={() => setSheetOpen(false)} />
          <div ref={sheetRef} className={styles.sheet} role="dialog" aria-modal="true" aria-label="Menu dashboard">
            <div className={styles.sheetTitle}>
              {account.displayName || email || "Akun saya"}
            </div>
            {navItems.map((item) => (
              <Link
                key={item.name}
                href={item.href}
                className={`${styles.navLink} ${isActive(item) ? styles.navLinkActive : ""}`}
                onClick={() => setSheetOpen(false)}
              >
                {item.icon}
                <span>{item.name}</span>
              </Link>
            ))}
            <button
              type="button"
              className={styles.navLink}
              style={{ width: "100%", border: "none", background: "transparent", fontFamily: "inherit", cursor: "pointer", color: "#c2410c" }}
              onClick={onLogout}
            >
              {ICONS.logout}
              <span>Keluar</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
