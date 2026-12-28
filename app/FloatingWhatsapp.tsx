"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { LandingContent } from "@/lib/landing-content";
import {
  hasWhatsappPanelAutoShown,
  markWhatsappPanelAutoShown,
  OPEN_WHATSAPP_PANEL_EVENT,
  type OpenWhatsappPanelDetail,
} from "@/lib/wa-panel";
import { captureUtmSource, trackWebsiteInquiry } from "@/lib/website-inquiry";
import BrandLogo from "@/components/BrandLogo";
import { useWhatsapp, WHATSAPP_ICON_PATH } from "./useWhatsapp";
import styles from "./page.module.css";

/**
 * Panel chat + pil floating WhatsApp (Lighthouse Tahap 1: dimuat lazy
 * oleh LazyFloatingWhatsapp setelah idle/aksi pertama; pil statis
 * HTML/CSS tampil duluan dengan markup yang sama persis).
 */

/**
 * Floating WhatsApp di pojok kanan bawah semua halaman publik dan halaman
 * demo — TIDAK di halaman undangan live pelanggan. Pil "Gratis
 * Konsultasi!" langsung muncul sejak halaman dibuka, tanpa menunggu aksi
 * user, dan ditekan langsung mengarahkan ke WhatsApp (BUKAN membuka
 * panel). Panel chat WhatsApp di atasnya baru muncul terbuka setelah user
 * beraksi (scroll/klik/sentuh/keyboard). Tombol kirim di panel juga
 * langsung mengarahkan ke WhatsApp dengan pesan yang sudah terisi. Nomor
 * diambil dari konten CMS (default nomor resmi Ulemika) atau env lewat
 * useWhatsapp. Tombol chat di kartu tema juga memunculkan panel ini.
 */
const WA_GREETING =
  "Halo! Selamat datang di Ulemika. Chat kami untuk konsultasi tema dan paket undanganmu.";

/**
 * Bubble teks sambutan panel chat: diketik huruf demi huruf setiap panel
 * muncul (komponen ini baru terpasang saat panel terbuka, jadi animasi
 * terputar ulang tiap dibuka), diawali indikator mengetik sebentar dan
 * jeda alami setelah tanda baca, supaya panel terasa benar-benar
 * interaktif dan aktif seperti chat sungguhan. User yang memilih
 * reduced-motion langsung melihat teks utuh tanpa animasi.
 */
function WaPanelGreeting() {
  const [typedCount, setTypedCount] = useState(() =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? WA_GREETING.length
      : 0,
  );

  useEffect(() => {
    if (typedCount >= WA_GREETING.length) return;
    let count = 0;
    let timer = 0;
    const tick = () => {
      count += 1;
      setTypedCount(count);
      if (count >= WA_GREETING.length) return;
      const ch = WA_GREETING[count - 1];
      const delay = ch === "." || ch === "!" ? 280 : ch === "," ? 160 : 24;
      timer = window.setTimeout(tick, delay);
    };
    timer = window.setTimeout(tick, 650);
    return () => window.clearTimeout(timer);
    // Hanya sekali saat bubble terpasang (panel dibuka).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <p className={styles.waPanelBubble} aria-label={WA_GREETING}>
      {typedCount === 0 ? (
        <span className={styles.waTypingDots} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      ) : (
        <span aria-hidden="true">
          {WA_GREETING.slice(0, typedCount)}
          {typedCount < WA_GREETING.length && (
            <span className={styles.waTypingCaret} />
          )}
        </span>
      )}
    </p>
  );
}

export function FloatingWhatsapp({
  content,
  lifted = false,
  iconOnly = false,
  disablePanel = false,
  columnAligned = false,
  initialPanelOpen = false,
  initialMessage = "",
  entranceAnimation = true,
}: {
  content: LandingContent;
  /** Naikkan di atas pil demo agar tidak menimpa banner contoh. */
  lifted?: boolean;
  /** Tampilkan ikon WhatsApp saja tanpa label teks. */
  iconOnly?: boolean;
  /** Nonaktifkan panel chat di halaman demo agar tidak terbuka. */
  disablePanel?: boolean;
  /** Sejajarkan widget dengan tepi kanan kolom undangan 430px di desktop. */
  columnAligned?: boolean;
  /** Panel langsung terbuka: aksi pertama user terjadi sebelum chunk lazy termuat. */
  initialPanelOpen?: boolean;
  /** Pesan konteks (tombol chat kartu tema) yang tiba sebelum chunk lazy termuat. */
  initialMessage?: string;
  /** Matikan animasi masuk bila pil statis sudah tampil (anti kedip saat swap). */
  entranceAnimation?: boolean;
}) {
  const { whatsapp, waHref, trackWa } = useWhatsapp(content);
  const [open, setOpen] = useState(initialPanelOpen && !disablePanel);
  const [message, setMessage] = useState(initialMessage);
  // Pil "Gratis Konsultasi!" langsung tampil sejak halaman dibuka.
  // Panel chat muncul terbuka hanya setelah user beraksi
  // (scroll/klik/sentuh/keyboard), supaya tidak mengganggu flow awal
  // halaman maupun cover demo. Kemunculan otomatis itu hanya sekali
  // per sesi: penandanya disimpan di sessionStorage (lib/wa-panel),
  // jadi pindah halaman lewat navbar/footer atau membuka halaman
  // template/demo tidak memunculkannya lagi, walau komponen ini
  // terpasang ulang di halaman baru. Sekali ditutup user, panel hanya
  // dibuka lagi oleh tombol chat kartu tema.
  const [panelRevealed, setPanelRevealed] = useState(
    () =>
      initialPanelOpen ||
      (typeof window !== "undefined" && hasWhatsappPanelAutoShown()),
  );
  const panelId = useId();
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    captureUtmSource();
  }, []);

  useEffect(() => {
    if (initialPanelOpen && initialMessage) {
      const t = window.setTimeout(() => {
        inputRef.current?.focus({ preventScroll: true });
      }, 60);
      return () => window.clearTimeout(t);
    }
    // Hanya saat mount dari pemicu lazy.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!whatsapp || panelRevealed) return;
    if (disablePanel) return;
    // Sudah pernah muncul otomatis di sesi ini (halaman mana pun):
    // jangan pasang listener aksi pertama sama sekali.
    if (hasWhatsappPanelAutoShown()) return;
    const reveal = () => {
      // Tandai sebelum membuka, agar navigasi berikutnya dalam sesi
      // yang sama tidak memunculkan panel ini lagi secara otomatis.
      markWhatsappPanelAutoShown();
      setPanelRevealed(true);
      setOpen(true);
    };
    // Klik pada pil itu sendiri langsung ke WhatsApp; jangan ikut
    // memunculkan panel di belakang tab WhatsApp yang baru terbuka.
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
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", reveal);
      window.removeEventListener("touchmove", reveal);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", reveal);
    };
  }, [whatsapp, panelRevealed, disablePanel]);

  // Tombol chat di kartu tema juga memunculkan panel ini (selain aksi
  // awal user): panel dibuka lagi walau sebelumnya sudah ditutup, pesan
  // konteks template diisikan, dan kotak tulis difokuskan.
  useEffect(() => {
    if (!whatsapp || disablePanel) return;
    const onOpenPanel = (e: Event) => {
      const detail = (e as CustomEvent<OpenWhatsappPanelDetail>).detail;
      if (detail?.message) setMessage(detail.message);
      // User sudah melihat panel lewat tombol kartu tema, jadi
      // kemunculan otomatis tidak perlu terjadi lagi di sesi ini.
      markWhatsappPanelAutoShown();
      setPanelRevealed(true);
      setOpen(true);
      window.setTimeout(() => {
        inputRef.current?.focus({ preventScroll: true });
      }, 60);
    };
    window.addEventListener(OPEN_WHATSAPP_PANEL_EVENT, onOpenPanel);
    return () => window.removeEventListener(OPEN_WHATSAPP_PANEL_EVENT, onOpenPanel);
  }, [whatsapp, disablePanel]);

  if (!whatsapp) return null;

  const send = () => {
    const rawText =
      message.trim() || "Halo Ulemika, saya mau konsultasi undangan digital.";
    const utm = captureUtmSource();
    trackWebsiteInquiry({
      eventType: "whatsapp_click",
      targetKey: "floating-panel",
      utmSource: utm,
    });
    const sourceLabel =
      typeof window !== "undefined" ? window.location.pathname : "";
    const meta = [
      sourceLabel ? `halaman ${sourceLabel}` : "",
      utm ? `utm:${utm}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const text = meta ? `${rawText} [${meta}]` : rawText;
    window.open(waHref(text), "_blank", "noopener,noreferrer");
  };

  return (
    <div
      className={`${styles.waFloatWrap}${lifted ? ` ${styles.waFloatLifted}` : ""}${iconOnly ? ` ${styles.waFloatIconOnly}` : ""}${columnAligned ? ` ${styles.waFloatColumn}` : ""}`}
      data-wa-float="true"
      style={entranceAnimation ? undefined : { animation: "none" }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      {!disablePanel && open && (
        <section id={panelId} className={styles.waPanel} aria-label="Chat WhatsApp Ulemika">
          <div className={styles.waPanelHeader}>
            <span className={styles.waPanelAvatar}>
              <BrandLogo variant="mark" height={26} alt="" />
              <i className={styles.waPanelOnline} aria-hidden="true" />
            </span>
            <span className={styles.waPanelTitle}>
              <strong>Ulemika</strong>
              <small>Online · konsultasi undangan digital</small>
            </span>
            <button
              type="button"
              className={styles.waPanelClose}
              aria-label="Tutup chat WhatsApp"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </div>
          <div className={styles.waPanelBody}>
            <span className={styles.waPanelDay}>HARI INI</span>
            <WaPanelGreeting />
          </div>
          <form
            className={styles.waPanelForm}
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <textarea
              ref={inputRef}
              className={styles.waPanelInput}
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tulis pesanmu..."
              aria-label="Tulis pesanmu"
            />
            <button type="submit" className={styles.waPanelSend}>
              Kirim pesan
            </button>
          </form>
        </section>
      )}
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
