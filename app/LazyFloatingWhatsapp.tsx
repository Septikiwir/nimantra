"use client";

/**
 * Floating WhatsApp lazy (Lighthouse Tahap 1).
 *
 * Pil "Gratis Konsultasi!" dirender statis dari HTML/CSS sejak halaman
 * dibuka — markup, kelas, href, dan tracking klik sama persis dengan
 * widget penuh — sedangkan panel chat (chunk FloatingWhatsapp) baru
 * dimuat setelah browser idle atau aksi pertama user, mana yang lebih
 * dulu. Perilaku panel tidak berubah: terbuka sekali per sesi setelah
 * aksi pertama, atau lewat tombol chat kartu tema
 * (OPEN_WHATSAPP_PANEL_EVENT); aksi yang terjadi sebelum chunk termuat
 * diteruskan sebagai initialPanelOpen/initialMessage. Di halaman demo
 * (disablePanel) pil statis tampil sama dan chunk menyusul saat idle.
 */

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { LandingContent } from "@/lib/landing-content";
import {
  hasWhatsappPanelAutoShown,
  markWhatsappPanelAutoShown,
  OPEN_WHATSAPP_PANEL_EVENT,
  type OpenWhatsappPanelDetail,
} from "@/lib/wa-panel";
import { useWhatsapp, WHATSAPP_ICON_PATH } from "./useWhatsapp";
import styles from "./page.module.css";

const FloatingWhatsapp = dynamic(
  () => import("./FloatingWhatsapp").then((m) => m.FloatingWhatsapp),
  { ssr: false },
);

export default function LazyFloatingWhatsapp({
  content,
  lifted = false,
  iconOnly = false,
  disablePanel = false,
  columnAligned = false,
}: {
  content: LandingContent;
  lifted?: boolean;
  iconOnly?: boolean;
  disablePanel?: boolean;
  columnAligned?: boolean;
}) {
  const { whatsapp, waHref, trackWa } = useWhatsapp(content);
  const [loaded, setLoaded] = useState(false);
  const [initialPanelOpen, setInitialPanelOpen] = useState(false);
  const [initialMessage, setInitialMessage] = useState("");
  const loadedRef = useRef(false);

  useEffect(() => {
    if (!whatsapp) return;
    let cancelled = false;
    const load = (openPanel: boolean, message = "") => {
      if (cancelled || loadedRef.current) return;
      loadedRef.current = true;
      // Pil statis tetap tampil sampai chunk benar-benar tiba, jadi
      // swap ke widget penuh tidak pernah menghilangkan pil sesaat.
      import("./FloatingWhatsapp")
        .then(() => {
          if (cancelled) return;
          if (openPanel) setInitialPanelOpen(true);
          if (message) setInitialMessage(message);
          setLoaded(true);
        })
        .catch(() => {
          loadedRef.current = false;
        });
    };

    // Muat saat idle agar panel siap sebelum user beraksi; timeout
    // menjamin chunk tetap tiba walau halaman sibuk.
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleId = 0;
    let timerId = 0;
    if (typeof win.requestIdleCallback === "function") {
      idleId = win.requestIdleCallback(() => load(false), { timeout: 3500 });
    } else {
      timerId = window.setTimeout(() => load(false), 2500);
    }

    if (disablePanel) {
      return () => {
        cancelled = true;
        if (idleId && typeof win.cancelIdleCallback === "function") {
          win.cancelIdleCallback(idleId);
        }
        if (timerId) window.clearTimeout(timerId);
      };
    }

    // Aksi pertama sebelum chunk termuat: panel tetap terbuka sekali
    // per sesi, persis perilaku widget penuh.
    const reveal = () => {
      if (hasWhatsappPanelAutoShown()) {
        load(false);
        return;
      }
      markWhatsappPanelAutoShown();
      load(true);
    };
    const onPointerDown = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest?.("[data-wa-pill]")) return;
      reveal();
    };
    const onScroll = () => {
      if (window.scrollY > 80) reveal();
    };
    const opts: AddEventListenerOptions = { passive: true, once: true };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", reveal, opts);
    window.addEventListener("touchmove", reveal, opts);
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("keydown", reveal, { once: true });
    onScroll();

    // Tombol chat kartu tema sebelum chunk termuat.
    const onOpenPanel = (e: Event) => {
      const detail = (e as CustomEvent<OpenWhatsappPanelDetail>).detail;
      markWhatsappPanelAutoShown();
      load(true, detail?.message ?? "");
    };
    window.addEventListener(OPEN_WHATSAPP_PANEL_EVENT, onOpenPanel);

    return () => {
      cancelled = true;
      if (idleId && typeof win.cancelIdleCallback === "function") {
        win.cancelIdleCallback(idleId);
      }
      if (timerId) window.clearTimeout(timerId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", reveal);
      window.removeEventListener("touchmove", reveal);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", reveal);
      window.removeEventListener(OPEN_WHATSAPP_PANEL_EVENT, onOpenPanel);
    };
  }, [whatsapp, disablePanel]);

  if (!whatsapp) return null;

  if (loaded) {
    return (
      <FloatingWhatsapp
        content={content}
        lifted={lifted}
        iconOnly={iconOnly}
        disablePanel={disablePanel}
        columnAligned={columnAligned}
        initialPanelOpen={initialPanelOpen}
        initialMessage={initialMessage}
        entranceAnimation={false}
      />
    );
  }

  // Pil statis: markup sama persis dengan pil widget penuh.
  return (
    <div
      className={`${styles.waFloatWrap}${lifted ? ` ${styles.waFloatLifted}` : ""}${iconOnly ? ` ${styles.waFloatIconOnly}` : ""}${columnAligned ? ` ${styles.waFloatColumn}` : ""}`}
      data-wa-float="true"
    >
      <a
        data-wa-pill="true"
        className={styles.waFloat}
        href={waHref("Halo Ulemika, saya mau konsultasi undangan digital.")}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) =>
          trackWa(
            "floating-pill",
            e,
            "Halo Ulemika, saya mau konsultasi undangan digital."
          )
        }
        aria-label="Gratis konsultasi, langsung chat WhatsApp Ulemika"
      >
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d={WHATSAPP_ICON_PATH} />
        </svg>
        {!iconOnly && "Gratis Konsultasi!"}
      </a>
    </div>
  );
}
