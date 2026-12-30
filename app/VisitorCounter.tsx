"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { trackVisitorSessionOnce } from "@/lib/website-inquiry";

/**
 * Penghitung sesi pengunjung halaman publik untuk Inquiry Website.
 * Satu beacon kecil per sesi browser, dikirim saat browser idle agar
 * tidak bersaing dengan render halaman. Tanpa cookie, tanpa identifier,
 * dan menghormati Do Not Track / Global Privacy Control. Batas halaman
 * publik sama dengan GA (undangan live customer tidak dihitung).
 */
export default function VisitorCounter() {
  const pathname = usePathname() || "/";

  useEffect(() => {
    let cancelled = false;
    const send = () => {
      if (!cancelled) trackVisitorSessionOnce(pathname);
    };
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === "function") {
      const idleId = win.requestIdleCallback(send, { timeout: 2000 });
      return () => {
        cancelled = true;
        win.cancelIdleCallback?.(idleId);
      };
    }
    const timer = window.setTimeout(send, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [pathname]);

  return null;
}
