"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import NotificationBell from "./NotificationBell";
import WorkspaceChrome from "./WorkspaceChrome";
import {
  WORKSPACE_CHANGED_EVENT,
  getImpersonationSession,
  setImpersonationSession,
  setSelectedWorkspace,
} from "@/lib/workspace-client";
import { fetchAccountOverview, invalidateAccountCache } from "@/lib/account-client";
import { canSeeAdminPath, isWebsiteAdmin } from "@/lib/account-access";
import { destinationForRole, memberPathForAdminPath } from "@/lib/dashboard-routes";
import type { AccountRole } from "@/lib/plans";
import { CMS_PAGES, CMS_PAGE_CHANGE_EVENT, parseCmsPageId } from "@/lib/landing-cms-pages";
import "./admin.css";
import "@/lib/display-fonts";
import BrandLogo from "@/components/BrandLogo";

export default function AdminLayoutClient({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [authChecked, setAuthChecked] = React.useState(false);
  // Pintu masuk terpisah: /admin tanpa sesi diarahkan ke /admin/login
  // (login admin), bukan ke /login pengguna. phase "admin-login"
  // berarti sesi yang baru muncul berasal dari form admin itu, sehingga
  // akun member tidak ditampilkan dashboard lewat pintu admin.
  const [phase, setPhase] = React.useState<"checking" | "admin-login" | "dashboard">("checking");
  const phaseRef = React.useRef(phase);
  React.useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  const leavingRef = React.useRef(false);
  const pathnameRef = React.useRef(pathname);
  React.useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);
  const [userEmail, setUserEmail] = React.useState("");
  const [isCollapsed, setIsCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [isMobile, setIsMobile] = React.useState(false);
  const mobileMenuBtnRef = React.useRef<HTMLButtonElement | null>(null);
  React.useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  React.useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
        mobileMenuBtnRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);
  const [accountOpen, setAccountOpen] = React.useState(false);
  const [accountRole, setAccountRole] = React.useState<AccountRole | null>(null);
  const [accountStatus, setAccountStatus] = React.useState<string | null>(null);
  const [cmsExpandedOverride, setCmsExpandedOverride] = React.useState<boolean | null>(null);
  const activeCmsPage = React.useSyncExternalStore(
    (onStoreChange) => {
      if (typeof window === "undefined") return () => {};
      window.addEventListener("popstate", onStoreChange);
      window.addEventListener(CMS_PAGE_CHANGE_EVENT, onStoreChange);
      return () => {
        window.removeEventListener("popstate", onStoreChange);
        window.removeEventListener(CMS_PAGE_CHANGE_EVENT, onStoreChange);
      };
    },
    () =>
      typeof window === "undefined"
        ? "landing"
        : parseCmsPageId(new URLSearchParams(window.location.search).get("page")),
    () => "landing"
  );

  React.useEffect(() => {
    document.body.style.display = "block";
    document.body.style.justifyContent = "initial";
    document.body.style.width = "100%";
    document.body.style.minHeight = "100vh";
    return () => {
      document.body.style.display = "";
      document.body.style.justifyContent = "";
      document.body.style.width = "";
      document.body.style.minHeight = "";
    };
  }, []);

  // Client-side guard: /admin tanpa sesi diarahkan ke /admin/login;
  // /login adalah halaman pengguna. (Server-side enforcement via
  // @supabase/ssr + middleware is the next step; the mutation APIs
  // already verify the session token on the server.)
  React.useEffect(() => {
    let active = true;
    const claimTeamInBackground = (accessToken: string, userId?: string) => {
      const claimKey = userId ? `ulemika:team-claimed:${userId}` : "";
      try {
        if (claimKey && typeof window !== "undefined" && window.sessionStorage.getItem(claimKey) === "1") {
          return;
        }
      } catch {
        // Ignore sessionStorage restrictions.
      }
      fetch("/api/account/team/claim", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
      })
        .then((res) => res.json().catch(() => null))
        .then((data) => {
          try {
            if (claimKey && typeof window !== "undefined") {
              window.sessionStorage.setItem(claimKey, "1");
            }
          } catch {
            // Ignore.
          }
          if (data?.claimed > 0 && typeof window !== "undefined") {
            invalidateAccountCache();
            window.dispatchEvent(new Event(WORKSPACE_CHANGED_EVENT));
          }
        })
        .catch(() => {});
    };

    const loadAccount = async (accessToken: string, viaAdminLogin: boolean) => {
      let role: AccountRole = "member";
      try {
        const overview = await fetchAccountOverview({ accessToken });
        if (!active) return;
        const acc = overview.account;
        role = acc.role;
        setAccountRole(role);
        setAccountStatus(acc.status || null);
        if (role === "member" && !viaAdminLogin) {
          // Dashboard pengguna/vendor di /dashboard; /admin khusus
          // admin utama dan operator. Bookmark lama dipetakan.
          router.replace(
            acc.status === "pending_onboarding"
              ? "/onboarding"
              : memberPathForAdminPath(pathnameRef.current)
          );
          return;
        }
        claimTeamInBackground(accessToken, acc.userId);
      } catch {
        if (active) setAccountRole("member");
      }
      if (viaAdminLogin && role === "member") {
        // Akun pengguna masuk lewat pintu admin: tetap di form admin.
        // LoginForm melepas sesi dan mengarahkan ke /login.
        return;
      }
      if (active) {
        setPhase("dashboard");
        setAuthChecked(true);
      }
    };
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return;
      if (!session) {
        router.replace("/admin/login");
        return;
      }
      setUserEmail(session.user.email || "");
      void loadAccount(session.access_token, false);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        if (leavingRef.current) return;
        setAuthChecked(false);
        setAccountRole(null);
        setAccountStatus(null);
        setUserEmail("");
        router.replace("/admin/login");
      } else {
        setUserEmail(session.user.email || "");
        void loadAccount(session.access_token, phaseRef.current === "admin-login");
      }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router]);

  const handleLogout = async () => {
    const wasMember = accountRole === "member";
    if (wasMember) leavingRef.current = true;
    invalidateAccountCache();
    setImpersonationSession(null);
    setSelectedWorkspace(null);
    await supabase.auth.signOut();
    // Pengguna kembali ke halaman masuk pengguna; admin/operator
    // kembali ke pintu admin di /admin/login.
    router.replace(wasMember ? "/login" : "/admin/login");
    router.refresh();
  };

  type NavItem = {
    name: string;
    href: string;
    group: "Manajemen" | "Bisnis" | "Website & Akun";
    roles: AccountRole[];
    hasCmsChildren?: boolean;
    icon: React.ReactNode;
  };

  const navItems: NavItem[] = [
    { name: "Undangan", href: "/admin", group: "Manajemen", roles: ["super_admin", "operator"], icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg> },
    { name: "Kiriman", href: "/admin/leads", group: "Manajemen", roles: ["super_admin", "operator"], icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg> },
    { name: "Analitik", href: "/admin/analytics", group: "Manajemen", roles: ["super_admin", "operator"], icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 20V10"/><path d="M12 20V4"/><path d="M6 20V14"/></svg> },
    { name: "Pengguna", href: "/admin/users", group: "Bisnis", roles: ["super_admin"], icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></svg> },
    { name: "Inquiry", href: "/admin/inquiry", group: "Bisnis", roles: ["super_admin", "website_admin"], icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 10h8M8 14h5"/></svg> },
    { name: "Promo", href: "/admin/promo", group: "Bisnis", roles: ["super_admin", "website_admin"], icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 14.4 7.2 16.9l.9-5.4L4.2 7.7l5.4-.8z"/></svg> },
    { name: "Konten Website", href: "/admin/landing", group: "Website & Akun", roles: ["super_admin", "website_admin"], hasCmsChildren: true, icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg> },
    { name: "Pengaturan", href: "/admin/settings", group: "Website & Akun", roles: ["super_admin", "operator"], icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z"/></svg> },
  ];

  const impersonating = Boolean(getImpersonationSession());
  const visibleNavItems = navItems.filter((item) => {
    if (impersonating) {
      return !["/admin/users", "/admin/leads", "/admin/landing", "/admin/promo", "/admin/inquiry"].includes(item.href);
    }
    if (!accountRole || accountRole === "member") {
      return ["/admin", "/admin/analytics", "/admin/settings"].includes(item.href);
    }
    return item.roles.includes(accountRole);
  });

  const navGroups = (["Manajemen", "Bisnis", "Website & Akun"] as const)
    .map((label) => ({
      label,
      items: visibleNavItems.filter((item) => item.group === label),
    }))
    .filter((group) => group.items.length > 0);

  const onLandingRoute = pathname.startsWith("/admin/landing");
  const cmsExpanded = cmsExpandedOverride ?? onLandingRoute;
  const blockedAdminPage = Boolean(
    accountRole &&
      accountRole !== "member" &&
      !canSeeAdminPath({ role: accountRole }, pathname)
  );

  React.useEffect(() => {
    if (!accountRole) return;
    if (
      accountRole === "member" &&
      (pathname.startsWith("/admin/leads") || pathname.startsWith("/admin/landing") || pathname.startsWith("/admin/users") || pathname.startsWith("/admin/promo") || pathname.startsWith("/admin/inquiry"))
    ) {
      router.replace("/dashboard");
      return;
    }
    if (accountRole !== "member" && !canSeeAdminPath({ role: accountRole }, pathname)) {
      router.replace(destinationForRole(accountRole, accountStatus || "active"));
    }
  }, [accountRole, accountStatus, pathname, router]);

  const isNavActive = (href: string) => {
    if (href === "/admin") {
      return pathname === "/admin" || pathname.startsWith("/admin/new") || pathname.startsWith("/admin/edit");
    }
    return pathname.startsWith(href);
  };

  // Check if we're on a form page (new/edit) - hide bottom nav there since they have sticky action bar
  const isFormPage = pathname.startsWith("/admin/new") || pathname.startsWith("/admin/edit");

  // Generate breadcrumb segments
  const breadcrumbs = React.useMemo(() => {
    const segments = pathname.split("/").filter(Boolean);
    const crumbs: { label: string; href: string }[] = [];
    if (segments.length >= 1 && !isWebsiteAdmin({ role: accountRole ?? "member" })) {
      crumbs.push({ label: "Undangan", href: "/admin" });
    }
    if (segments.includes("new")) crumbs.push({ label: "Buat Baru", href: "/admin/new" });
    else if (segments.includes("edit")) {
      crumbs.push({ label: "Ubah", href: pathname });
      const slug = segments[segments.length - 1];
      if (slug !== "edit") crumbs.push({ label: decodeURIComponent(slug), href: pathname });
    }
    else if (segments.includes("guests")) {
      crumbs.push({ label: "Tamu", href: pathname });
      const slug = segments[segments.length - 1];
      if (slug !== "guests") crumbs.push({ label: decodeURIComponent(slug), href: pathname });
    }
    else if (segments.includes("analytics")) crumbs.push({ label: "Analitik", href: "/admin/analytics" });
    else if (segments.includes("users")) crumbs.push({ label: "Pengguna & Kredit", href: "/admin/users" });
    else if (segments.includes("promo")) crumbs.push({ label: "Promo & Kupon", href: "/admin/promo" });
    else if (segments.includes("inquiry")) crumbs.push({ label: "Inquiry Website", href: "/admin/inquiry" });
    else if (segments.includes("leads")) crumbs.push({ label: "Kiriman Masuk", href: "/admin/leads" });
    else if (segments.includes("landing")) {
      crumbs.push({ label: "Konten Website", href: "/admin/landing" });
      const activeMeta = CMS_PAGES.find((page) => page.id === activeCmsPage);
      if (activeMeta) {
        crumbs.push({
          label: activeMeta.label,
          href: `/admin/landing?page=${activeMeta.id}`,
        });
      }
    }
    else if (segments.includes("settings")) crumbs.push({ label: "Pengaturan", href: "/admin/settings" });
    return crumbs;
  }, [accountRole, activeCmsPage, pathname]);

  const mobileBottomItems = visibleNavItems.slice(0, 3);

  const sidebarWidth = isCollapsed ? "72px" : "260px";

  if (pathname === "/admin/login") {
    // Halaman login admin dirender tanpa shell dashboard admin.
    return <>{children}</>;
  }

  if (!authChecked) {
    return (
      <div className="admin-body" style={{ display: "flex", minHeight: "100vh", alignItems: "center", justifyContent: "center" }}>
        <span className="inline-block w-8 h-8 border-2 border-blue-600/30 border-t-blue-600 rounded-full animate-spin" role="status" aria-label="Memeriksa sesi" />
      </div>
    );
  }

  return (
    <div className="admin-body" style={{ display: "flex", minHeight: "100vh" }}>
      <a href="#admin-main" className="admin-skip-link">Lewati ke konten</a>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div 
          className="fixed inset-0 bg-black/30 backdrop-blur-sm z-40 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* ═══ Mobile Top Bar ═══ */}
      <div className="admin-mobile-topbar">
        <button
          ref={mobileMenuBtnRef}
          type="button"
          className="admin-mobile-menu-btn"
          onClick={() => { setIsCollapsed(false); setMobileOpen(true); }}
          aria-label="Buka menu"
          aria-expanded={mobileOpen}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>
          </svg>
        </button>
        <div className="admin-logo-container" style={{ margin: 0, padding: 0 }}>
          <div className="admin-logo-box" style={{ width: 32, height: 32 }}><BrandLogo variant="mark" tone="putih" height={22} alt="" /></div>
          <div>
            <span className="admin-logo-text" style={{ fontSize: "1rem" }}>Ulemika</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <NotificationBell />
          <Link href="/admin/settings" aria-label="Pengaturan akun" title={userEmail || "Pengaturan akun"} className="w-9 h-9 rounded-full bg-gradient-to-br from-[#2b58fc] to-[#0139a8] flex items-center justify-center text-white text-xs font-bold" style={{ marginRight: 2 }}>
            {(userEmail?.[0] || "A").toUpperCase()}
          </Link>
        </div>
      </div>

      {/* ═══ Desktop Sidebar ═══ */}
      <aside
        className={`admin-sidebar ${mobileOpen ? "open" : ""} ${isCollapsed ? "admin-sidebar-collapsed" : ""}`}
        style={{ width: sidebarWidth }}
        inert={isMobile && !mobileOpen}
        aria-hidden={isMobile && !mobileOpen}
      >
        {/* Logo */}
        <div className="admin-sidebar-head flex items-center justify-between mb-5 px-1">
          {!isCollapsed && (
            <div className="admin-logo-container" style={{ margin: 0, padding: 0 }}>
              <div className="admin-logo-box"><BrandLogo variant="mark" tone="putih" height={24} alt="" /></div>
              <div>
                <span className="admin-logo-text">Ulemika</span>
                <span className="admin-logo-role">
                  {accountRole === "website_admin"
                    ? "Admin Website"
                    : accountRole === "operator"
                      ? "Operator Panel"
                      : "Admin Utama"}
                </span>
              </div>
            </div>
          )}
          <button
            type="button"
            className="admin-sidebar-close"
            onClick={() => { setMobileOpen(false); mobileMenuBtnRef.current?.focus(); }}
            aria-label="Tutup menu"
          >
            ×
          </button>
          <button
            className="admin-btn-icon admin-sidebar-collapse-btn"
            onClick={() => setIsCollapsed(!isCollapsed)}
            title={isCollapsed ? "Lebarkan sidebar" : "Ciutkan sidebar"}
            aria-label={isCollapsed ? "Lebarkan sidebar" : "Ciutkan sidebar"}
            style={{ border: "none" }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>
            </svg>
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1">
          {accountRole !== "operator" && accountRole !== "website_admin" && !impersonating && (
            <Link
              href="/admin/new"
              className="admin-nav-cta"
              title="Buat Undangan Baru"
              aria-label="Buat Undangan"
              onClick={() => setMobileOpen(false)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
              {!isCollapsed && <span>Buat Undangan</span>}
            </Link>
          )}
          {navGroups.map((group) => (
            <div key={group.label} className="admin-nav-group">
              {!isCollapsed && (
                <div className="admin-nav-group-label">{group.label}</div>
              )}
              {group.items.map((item) => {
                const isActive = isNavActive(item.href);
                if (item.hasCmsChildren && !isCollapsed) {
                  return (
                    <div key={item.href}>
                      <div className="admin-nav-parent">
                        <Link
                          href={item.href}
                          className={`admin-nav-link ${isActive ? "active" : ""}`}
                          title={item.name}
                          aria-label={item.name}
                          aria-current={isActive ? "page" : undefined}
                          onClick={() => {
                            setCmsExpandedOverride(true);
                            setMobileOpen(false);
                          }}
                        >
                          {item.icon}
                          <span>{item.name}</span>
                        </Link>
                        <button
                          type="button"
                          className="admin-nav-caret"
                          aria-expanded={cmsExpanded}
                          aria-label={cmsExpanded ? "Ciutkan daftar halaman website" : "Tampilkan daftar halaman website"}
                          onClick={() => setCmsExpandedOverride((prev) => !(prev ?? onLandingRoute))}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                            <polyline points="6 9 12 15 18 9"/>
                          </svg>
                        </button>
                      </div>
                      {cmsExpanded && (
                        <div className="admin-nav-sublist" role="region" aria-label="Halaman konten website">
                          {CMS_PAGES.map((page) => {
                            const subActive = onLandingRoute && activeCmsPage === page.id;
                            return (
                              <Link
                                key={page.id}
                                href={`/admin/landing?page=${page.id}`}
                                className={`admin-nav-sublink ${subActive ? "active" : ""}`}
                                aria-current={subActive ? "page" : undefined}
                                onClick={() => {
                                  setMobileOpen(false);
                                  requestAnimationFrame(() => {
                                    window.dispatchEvent(new CustomEvent(CMS_PAGE_CHANGE_EVENT));
                                  });
                                }}
                              >
                                <span className="admin-nav-subdot" aria-hidden="true" />
                                <span className="truncate">{page.navLabel}</span>
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                }
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`admin-nav-link ${isActive ? "active" : ""}`}
                    style={{
                      justifyContent: isCollapsed ? "center" : "flex-start",
                      padding: isCollapsed ? "0.625rem 0" : undefined,
                    }}
                    title={item.name}
                    aria-label={item.name}
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => {
                      setCmsExpandedOverride(null);
                      setMobileOpen(false);
                    }}
                  >
                    {item.icon}
                    {!isCollapsed && <span>{item.name}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom section */}
        <div className="pt-3 mt-auto" style={{ borderTop: "1px solid var(--color-admin-border)" }}>
          {!isCollapsed && (
            <div className="flex items-center gap-2.5 px-2.5 py-2 mb-2 rounded-xl" style={{ background: "#faf8f4", border: "1px solid var(--color-admin-border)" }}>
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#2b58fc] to-[#0139a8] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                {(userEmail?.[0] || "A").toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-admin-text truncate">
                  {accountRole === "super_admin"
                    ? "Admin Utama"
                    : accountRole === "website_admin"
                      ? "Admin Website"
                      : accountRole === "operator"
                        ? "Operator"
                        : "Member"}
                </div>
                <div className="text-[11px] text-admin-text-muted truncate" title={userEmail}>{userEmail || "admin@nimantra.id"}</div>
              </div>
            </div>
          )}
          {isCollapsed && (
            <Link href="/admin/settings" className="admin-sidebar-account" title={userEmail || "Pengaturan akun"} aria-label="Pengaturan akun">
              {(userEmail?.[0] || "A").toUpperCase()}
            </Link>
          )}
          <button
            onClick={handleLogout}
            title="Keluar"
            aria-label="Keluar"
            className="admin-nav-link w-full text-red-600 hover:bg-red-50 hover:text-red-700"
            style={{
              justifyContent: isCollapsed ? "center" : "flex-start",
              padding: isCollapsed ? "0.625rem 0" : undefined,
              background: "transparent",
              border: "none",
              cursor: "pointer",
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>
            </svg>
            {!isCollapsed && <span className="text-sm">Keluar</span>}
          </button>
        </div>
      </aside>

      {/* ═══ Main Content ═══ */}
      <div className="admin-main-content flex-1 flex flex-col min-h-screen" style={{ marginLeft: sidebarWidth, transition: "margin-left 0.3s cubic-bezier(0.4,0,0.2,1)" }}>
        {/* Desktop Top Header */}
        <header className="admin-desktop-header h-16 bg-white border-b border-admin-border flex items-center justify-between admin-topbar sticky top-0 z-40">
          {/* Breadcrumb */}
          <div className="flex items-center gap-4">
            <div className="admin-breadcrumb">
              {breadcrumbs.map((crumb, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <span className="separator">/</span>}
                  {i === breadcrumbs.length - 1 ? (
                    <span className="current">{crumb.label}</span>
                  ) : (
                    <Link href={crumb.href}>{crumb.label}</Link>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Right side: notifications + account menu */}
          <div className="admin-topbar-account" style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <NotificationBell />
            <button
              type="button"
              className="admin-topbar-account-btn"
              onClick={() => setAccountOpen(!accountOpen)}
              aria-haspopup="menu"
              aria-expanded={accountOpen}
              title={userEmail || "Akun"}
              aria-label="Menu akun"
            >
              <span className="admin-topbar-avatar" aria-hidden="true">
                {(userEmail?.[0] || "A").toUpperCase()}
              </span>
              <span className="admin-topbar-role">
                {accountRole === "super_admin"
                  ? "Admin"
                  : accountRole === "website_admin"
                    ? "Admin Website"
                    : accountRole === "operator"
                      ? "Operator"
                      : "Akun"}
              </span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true" style={{ color: "var(--color-admin-text-muted)" }}>
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </button>
            {accountOpen && (
              <>
                <div className="admin-account-backdrop" onClick={() => setAccountOpen(false)} />
                <div className="admin-account-menu" role="menu">
                  <div className="admin-account-email" title={userEmail}>{userEmail || "Administrator"}</div>
                  <Link href="/admin/settings" role="menuitem" onClick={() => setAccountOpen(false)}>Pengaturan</Link>
                  <button type="button" role="menuitem" onClick={handleLogout}>Keluar</button>
                </div>
              </>
            )}
          </div>
        </header>

        {/* Page Content */}
        <main id="admin-main" tabIndex={-1} className="admin-page-content w-full animate-fade-in">
          <WorkspaceChrome accountRole={accountRole} />
          {accountRole === "member" && accountStatus === "suspended" ? (
            <div className="admin-card" style={{ maxWidth: 640, margin: "40px auto" }}>
              <h1 className="admin-h1">
                Akun dinonaktifkan
              </h1>
              <p className="admin-p">
                Akun ini sedang dinonaktifkan. Hubungi admin Ulemika bila ini keliru.
              </p>
              <div className="flex gap-3" style={{ marginTop: 20 }}>
                <Link href="/contact-us" className="admin-btn admin-btn-primary">
                  Hubungi admin
                </Link>
                <button type="button" className="admin-btn" onClick={handleLogout}>
                  Keluar
                </button>
              </div>
            </div>
          ) : blockedAdminPage ? null : (
            children
          )}
        </main>
      </div>

      {/* ═══ Mobile Bottom Navigation ═══ */}
      {!isFormPage && (
        <nav className="admin-bottom-nav" aria-label="Navigasi utama admin">
          {mobileBottomItems.map((item) => {
            const isActive = isNavActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`admin-bottom-nav-item ${isActive ? "active" : ""}`}
                aria-current={isActive ? "page" : undefined}
              >
                {item.icon}
                <span>{item.name}</span>
              </Link>
            );
          })}
          {accountRole !== "operator" && accountRole !== "website_admin" && !impersonating && (
            <Link href="/admin/new" className="admin-bottom-nav-item fab-item" aria-label="Buat Undangan Baru">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
            </Link>
          )}
          <button
            type="button"
            className="admin-bottom-nav-item"
            onClick={() => { setIsCollapsed(false); setMobileOpen(true); }}
            aria-label="Menu lainnya"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>
            </svg>
            <span>Menu</span>
          </button>
        </nav>
      )}
    </div>
  );
}
