"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  isGaPublicPath,
  normalizeGoogleAnalyticsId,
} from "@/lib/google-analytics";

type GtagWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
};

function pushGtag(...args: unknown[]) {
  const w = window as GtagWindow;
  w.dataLayer = w.dataLayer || [];
  if (typeof w.gtag !== "function") {
    // Stub antrean resmi gtag sebelum gtag.js selesai dimuat.
    w.gtag = function gtagStub() {
      // eslint-disable-next-line prefer-rest-params
      w.dataLayer?.push(arguments);
    } as GtagWindow["gtag"];
  }
  w.gtag?.(...args);
}

/**
 * Tag GA4 halaman marketing. Measurement ID dibaca dari CMS lewat
 * /api/analytics-config hanya saat pengunjung berada di halaman
 * marketing publik; undangan live customer, portal tamu, admin, dan
 * dashboard tidak pernah memuat tag maupun mengirim pageview.
 *
 * Pageview dikirim manual per perubahan route (send_page_view: false)
 * agar navigasi SPA terhitung tepat satu kali per halaman.
 */
export default function GoogleAnalytics() {
  const pathname = usePathname() || "/";
  const [measurementId, setMeasurementId] = useState("");
  const fetchedRef = useRef(false);
  const lastPageRef = useRef("");

  useEffect(() => {
    if (fetchedRef.current || !isGaPublicPath(pathname)) return;
    fetchedRef.current = true;
    let cancelled = false;
    fetch("/api/analytics-config", { headers: { accept: "application/json" } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setMeasurementId(normalizeGoogleAnalyticsId(data.googleAnalyticsId));
      })
      .catch(() => {
        // Analitik tidak boleh mengganggu halaman bila config gagal.
      });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const configuredRef = useRef("");
  useEffect(() => {
    if (!measurementId || configuredRef.current === measurementId) return;
    configuredRef.current = measurementId;
    pushGtag("js", new Date());
    pushGtag("config", measurementId, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
  }, [measurementId]);

  useEffect(() => {
    if (!measurementId || !isGaPublicPath(pathname)) return;
    if (lastPageRef.current === pathname) return;
    lastPageRef.current = pathname;
    pushGtag("event", "page_view", {
      page_path: pathname,
      page_location: window.location.href,
      page_title: document.title,
    });
  }, [measurementId, pathname]);

  if (!measurementId || !isGaPublicPath(pathname)) return null;

  return (
    <>
      <Script
        id="ga4-gtag"
        src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
        strategy="afterInteractive"
      />
    </>
  );
}
