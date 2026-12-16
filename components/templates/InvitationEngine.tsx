"use client";

/**
 * Shared invitation engine for registry templates (foundation pilots:
 * Editorial Gading + Monogram Sakinah).
 *
 * Legacy V1–V4 each copy the same guest behaviour (cover, music, countdown,
 * RSVP/wishes fetch+submit, gift cards, QR modal, toast). New templates must
 * not copy it a fifth time: behaviour lives here once, and each template is
 * a visual variant (tokens + composition) on top. CSS is a scoped module —
 * nothing is added to the unscoped globals.css, and every fixed layer is
 * contained by the admin-preview / catalog rules for [data-nimantra-template].
 *
 * Contract with the three render surfaces:
 * - Guest (/{slug}/{template-id}): full behaviour, real slug.
 * - Admin preview: preview + previewOpened controlled outside, dummy slug,
 *   no fetch/submit, music never starts, no body scroll-lock.
 * - Catalog: preview + previewOpened, whole stage inert in CatalogPreview.
 */

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { QRCodeSVG } from "qrcode.react";
import { toJpeg } from "html-to-image";
import { supabase } from "@/lib/supabase";
import { submitGuestRsvp, submitGuestWish } from "@/lib/guest-client";
import { googleCalendarUrl, parseWeddingDate, withInvitationDefaults } from "@/lib/event-date";
import type { InvitationData, InvitationPayment, TemplateProps } from "@/lib/invitation-data";
import styles from "./pilots.module.css";

export type AdatVariant =
  | "sogan-keraton"
  | "priangan-teduh"
  | "songket-minang"
  | "kamboja-bali"
  | "ulos-danau"
  | "pucuk-melayu";

export type EngineVariant = "editorial-gading" | "monogram-sakinah" | AdatVariant;

interface AdatTheme {
  /** CSS-module token class for this variant. */
  className: string;
  /** Cover eyebrow naming the ceremony in its own tradition. */
  coverEyebrow: string;
  /** Event card titles [first ceremony, reception]. */
  eventTitles: [string, string];
  /** Fallbacks only — operator-filled greeting/quote data always wins. */
  greeting?: string;
  intro?: string;
  quote?: string;
  quoteRef?: string;
}

const ADAT_THEMES: Record<AdatVariant, AdatTheme> = {
  "sogan-keraton": {
    className: "sogan",
    coverEyebrow: "Pawiwahan",
    eventTitles: ["Akad Nikah", "Resepsi"],
  },
  "priangan-teduh": {
    className: "priangan",
    coverEyebrow: "Pernikahan",
    eventTitles: ["Akad Nikah", "Resepsi"],
  },
  "songket-minang": {
    className: "songket",
    coverEyebrow: "Baralek Gadang",
    eventTitles: ["Akad Nikah", "Baralek / Resepsi"],
  },
  "kamboja-bali": {
    className: "kamboja",
    coverEyebrow: "Pawiwahan",
    eventTitles: ["Pawiwahan", "Resepsi"],
    greeting: "Om Swastyastu",
    intro:
      "Atas asung kertha wara nugraha Ida Sang Hyang Widhi Wasa, kami bermaksud menyelenggarakan upacara pawiwahan putra-putri kami.",
    quote:
      "Dua hati yang dipertemukan dalam kasih, semoga langgeng dan berbahagia dalam menjalani kehidupan berumah tangga.",
    quoteRef: "Doa untuk kedua mempelai",
  },
  "ulos-danau": {
    className: "ulos",
    coverEyebrow: "Pesta Pernikahan",
    eventTitles: ["Akad / Pemberkatan", "Resepsi Adat"],
    greeting: "Horas, Mejuah-juah, Njuah-njuah",
    intro:
      "Dengan penuh syukur dan sukacita, kami bermaksud menyelenggarakan pernikahan putra-putri kami.",
  },
  "pucuk-melayu": {
    className: "pucuk",
    coverEyebrow: "Majelis Pernikahan",
    eventTitles: ["Akad Nikah", "Bersanding / Resepsi"],
  },
};

function isAdat(variant: EngineVariant): variant is AdatVariant {
  return variant in ADAT_THEMES;
}

/**
 * Original SVG ornament band per adat variant. Generic geometric motifs
 * drawn for Nimantra — no sacred symbols, no copied artwork.
 */
function AdatOrnament({ variant }: { variant: AdatVariant }) {
  const common = {
    className: styles.ornamentBand,
    viewBox: "0 0 360 44",
    fill: "none",
    "aria-hidden": true,
  } as const;
  switch (variant) {
    case "sogan-keraton":
      // Kawung-inspired overlapping circles, redrawn as plain geometry.
      return (
        <svg {...common}>
          {[30, 90, 150, 210, 270, 330].map((cx) => (
            <g key={cx} stroke="currentColor" strokeWidth="1.4">
              <circle cx={cx - 13} cy="22" r="13" />
              <circle cx={cx + 13} cy="22" r="13" />
              <circle cx={cx} cy="9" r="13" />
              <circle cx={cx} cy="35" r="13" />
            </g>
          ))}
        </svg>
      );
    case "priangan-teduh":
      // Layered Priangan hills over a woven diamond strip.
      return (
        <svg {...common}>
          <path d="M0 34 C50 12 90 26 130 16 C175 5 215 24 260 14 C300 6 335 18 360 12 L360 44 L0 44 Z" fill="currentColor" opacity="0.28" />
          <path d="M0 40 C60 24 120 34 180 26 C240 18 300 30 360 24 L360 44 L0 44 Z" fill="currentColor" opacity="0.5" />
          {[24, 72, 120, 168, 216, 264, 312].map((cx) => (
            <path key={cx} d={`M${cx} 6 l7 8 -7 8 -7 -8 Z`} stroke="currentColor" strokeWidth="1.3" />
          ))}
        </svg>
      );
    case "songket-minang":
      // Gonjong roofline silhouette above a songket diamond band.
      return (
        <svg {...common}>
          <path
            d="M20 30 C60 30 78 8 96 4 C112 14 124 22 150 22 L210 22 C236 22 248 14 264 4 C282 8 300 30 340 30"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {[45, 95, 145, 195, 245, 295].map((cx) => (
            <path key={cx} d={`M${cx} 32 l8 6 -8 6 -8 -6 Z`} fill="currentColor" opacity="0.85" />
          ))}
        </svg>
      );
    case "kamboja-bali":
      // Frangipani blossoms on a stem line — floral, not sacred iconography.
      return (
        <svg {...common}>
          <path d="M0 30 C90 18 270 18 360 30" stroke="currentColor" strokeWidth="1.4" opacity="0.6" />
          {[60, 130, 180, 230, 300].map((cx, i) => (
            <g key={cx} transform={`translate(${cx} ${i % 2 ? 16 : 24})`} fill="currentColor" opacity="0.9">
              {[0, 72, 144, 216, 288].map((deg) => (
                <ellipse key={deg} cx="0" cy="-8" rx="4.6" ry="9" transform={`rotate(${deg})`} />
              ))}
              <circle r="3" fill="var(--gold)" />
            </g>
          ))}
        </svg>
      );
    case "ulos-danau":
      // Ulos weave stripes with a lake-wave line through the middle.
      return (
        <svg {...common}>
          <rect x="0" y="4" width="360" height="5" fill="currentColor" />
          <rect x="0" y="13" width="360" height="2.5" fill="var(--gold)" />
          <path d="M0 24 q15 -8 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0" stroke="currentColor" strokeWidth="2" />
          <rect x="0" y="32" width="360" height="2.5" fill="var(--gold)" />
          <rect x="0" y="38" width="360" height="5" fill="currentColor" />
        </svg>
      );
    case "pucuk-melayu":
      // Pucuk rebung shoot triangles in a row.
      return (
        <svg {...common}>
          {[30, 75, 120, 165, 210, 255, 300, 345].map((cx) => (
            <g key={cx} stroke="currentColor" strokeWidth="1.5">
              <path d={`M${cx - 17} 40 L${cx} 6 L${cx + 17} 40`} />
              <path d={`M${cx - 9} 40 L${cx} 18 L${cx + 9} 40`} opacity="0.6" />
            </g>
          ))}
          <path d="M0 42 H360" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
  }
}

type Wish = { id: string; name: string; message: string; created_at: string };

const PREVIEW_WISHES: Wish[] = [
  { id: "preview-1", name: "Keluarga Contoh", message: "Barakallahu lakuma, semoga lancar sampai hari bahagia.", created_at: "" },
  { id: "preview-2", name: "Sahabat Contoh", message: "Selamat! Tidak sabar merayakan bersama kalian.", created_at: "" },
];

function initials(bride: string, groom: string): string {
  const first = (s: string) => (s.trim().charAt(0) || "N").toUpperCase();
  return `${first(bride)} & ${first(groom)}`;
}

function isVideoUrl(url: string): boolean {
  return /\.(mp4|webm|mov)(\?|#|$)/i.test(url);
}

function useCountdown(data: InvitationData) {
  const target = useMemo(
    () => parseWeddingDate(data.event.date, data.event.akad.time),
    [data.event.date, data.event.akad.time]
  );
  const [parts, setParts] = useState({ days: "00", hours: "00", mins: "00", secs: "00" });
  useEffect(() => {
    const tick = () => {
      const diff = target.getTime() - Date.now();
      if (Number.isNaN(diff) || diff <= 0) {
        setParts({ days: "00", hours: "00", mins: "00", secs: "00" });
        return;
      }
      const pad = (n: number) => String(n).padStart(2, "0");
      setParts({
        days: pad(Math.floor(diff / 864e5)),
        hours: pad(Math.floor(diff / 36e5) % 24),
        mins: pad(Math.floor(diff / 6e4) % 60),
        secs: pad(Math.floor(diff / 1e3) % 60),
      });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [target]);
  return { target, parts };
}

export default function InvitationEngine({
  variant,
  data: rawData,
  slug,
  preview = false,
  previewOpened,
  onPreviewOpenedChange,
}: TemplateProps & { variant: EngineVariant }) {
  const data = useMemo(() => withInvitationDefaults(rawData), [rawData]);
  const sakinah = variant === "monogram-sakinah";
  const adat = isAdat(variant) ? ADAT_THEMES[variant] : null;
  const rootRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const heroVideoRef = useRef<HTMLVideoElement>(null);
  const qrCardRef = useRef<HTMLDivElement>(null);

  const [internalOpened, setInternalOpened] = useState(false);
  const opened = preview ? Boolean(previewOpened) : internalOpened;
  const setOpened = useCallback(
    (next: boolean) => {
      if (preview) onPreviewOpenedChange?.(next);
      else setInternalOpened(next);
    },
    [preview, onPreviewOpenedChange]
  );

  const [guestName, setGuestName] = useState("Tamu Undangan");
  const [token, setToken] = useState("");
  const [showQr, setShowQr] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [toast, setToast] = useState("");
  const [lightbox, setLightbox] = useState("");
  const [wishes, setWishes] = useState<Wish[]>(preview ? PREVIEW_WISHES : []);
  const [stats, setStats] = useState(preview ? { hadir: 12, tidak: 3 } : { hadir: 0, tidak: 0 });
  const [rsvpName, setRsvpName] = useState("");
  const [attendance, setAttendance] = useState("Hadir");
  const [wishName, setWishName] = useState("");
  const [wishMessage, setWishMessage] = useState("");
  const [submitting, setSubmitting] = useState<"rsvp" | "wish" | "">("");

  const { target, parts } = useCountdown(data);
  const bride = data.couple.bride;
  const groom = data.couple.groom;
  const calendarUrl = googleCalendarUrl({
    title: `Pernikahan ${bride.shortName} & ${groom.shortName}`,
    start: target,
    location: [data.event.locationName, data.event.locationCity].filter(Boolean).join(", "),
    details: "Undangan pernikahan digital Nimantra",
  });

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3600);
  }, []);

  // Guest name + QR token come from the query string (guest surface only).
  useEffect(() => {
    if (preview) return;
    const params = new URLSearchParams(window.location.search);
    const raw =
      params.get("to") || params.get("tamu") || params.get("guest") || params.get("nama") || "";
    const name = raw.replace(/\s+/g, " ").trim().slice(0, 60);
    if (name) {
      setGuestName(name);
      setRsvpName(name);
      setWishName(name);
    }
    setToken(params.get("token") || "");
  }, [preview]);

  // Real wishes + RSVP counts, read anon like the legacy templates.
  // Preview/catalog never fetch: dummy slug, dummy data above.
  useEffect(() => {
    if (preview) return;
    let cancelled = false;
    (async () => {
      const [wishRes, hadirRes, tidakRes] = await Promise.all([
        supabase
          .from("wishes")
          .select("id, name, message, created_at")
          .eq("invitation_slug", slug)
          .order("created_at", { ascending: false })
          .limit(100),
        supabase
          .from("rsvp")
          .select("*", { count: "exact", head: true })
          .eq("invitation_slug", slug)
          .eq("attendance", "Hadir"),
        supabase
          .from("rsvp")
          .select("*", { count: "exact", head: true })
          .eq("invitation_slug", slug)
          .eq("attendance", "Tidak Hadir"),
      ]);
      if (cancelled) return;
      if (!wishRes.error && wishRes.data) setWishes(wishRes.data as Wish[]);
      setStats({ hadir: hadirRes.count ?? 0, tidak: tidakRes.count ?? 0 });
    })();
    return () => {
      cancelled = true;
    };
  }, [preview, slug]);

  // Reveal-on-scroll, scoped to this template root (legacy templates used
  // document-wide queries that could touch other surfaces).
  useEffect(() => {
    const root = rootRef.current;
    if (!root || preview) return;
    const els = root.querySelectorAll("[data-reveal]");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.setAttribute("data-visible", "true");
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.1 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [preview, opened]);

  // Music + hero video start only after the cover opens, never in preview.
  useEffect(() => {
    if (preview || !opened) return;
    if (data.media.music && audioRef.current) {
      audioRef.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
    heroVideoRef.current?.play().catch(() => undefined);
  }, [preview, opened, data.media.music]);

  useEffect(() => {
    if (preview) return;
    const onVisibility = () => {
      const audio = audioRef.current;
      if (!audio || !data.media.music) return;
      if (document.hidden && !audio.paused) audio.pause();
      else if (!document.hidden && opened && playing) audio.play().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [preview, opened, playing, data.media.music]);

  useEffect(() => {
    if (!showQr && !lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowQr(false);
        setLightbox("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showQr, lightbox]);

  const toggleMusic = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) audio.play().then(() => setPlaying(true)).catch(() => undefined);
    else {
      audio.pause();
      setPlaying(false);
    }
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} disalin.`);
    } catch {
      showToast(`Salin manual: ${text}`);
    }
  };

  const downloadQris = async (url: string) => {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = "qris-nimantra.png";
      a.click();
      URL.revokeObjectURL(href);
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  const downloadQrCard = async () => {
    if (!qrCardRef.current || exporting) return;
    setExporting(true);
    try {
      const url = await toJpeg(qrCardRef.current, { quality: 0.92, pixelRatio: 2 });
      const a = document.createElement("a");
      a.href = url;
      a.download = `qr-${slug}.jpg`;
      a.click();
    } catch {
      showToast("Kartu QR belum bisa diunduh. Coba tangkap layar sebagai cadangan.");
    } finally {
      setExporting(false);
    }
  };

  const submitRsvp = async (e: FormEvent) => {
    e.preventDefault();
    if (preview) return showToast("Mode pratinjau — kiriman tidak disimpan.");
    if (!rsvpName.trim()) return showToast("Isi nama terlebih dahulu.");
    setSubmitting("rsvp");
    const { error } = await submitGuestRsvp(
      { name: rsvpName.trim(), attendance, slug },
      e
    );
    setSubmitting("");
    if (error) return showToast("RSVP belum terkirim. Coba lagi sebentar lagi.");
    setStats((s) =>
      attendance === "Hadir" ? { ...s, hadir: s.hadir + 1 } : { ...s, tidak: s.tidak + 1 }
    );
    showToast("Terima kasih, konfirmasi kehadiranmu tersimpan.");
  };

  const submitWish = async (e: FormEvent) => {
    e.preventDefault();
    if (preview) return showToast("Mode pratinjau — kiriman tidak disimpan.");
    if (!wishName.trim() || !wishMessage.trim())
      return showToast("Isi nama dan ucapan terlebih dahulu.");
    setSubmitting("wish");
    const { error } = await submitGuestWish(
      { name: wishName.trim(), message: wishMessage.trim(), slug },
      e
    );
    setSubmitting("");
    if (error) return showToast("Ucapan belum terkirim. Coba lagi sebentar lagi.");
    setWishes((w) => [
      { id: `local-${Date.now()}`, name: wishName.trim(), message: wishMessage.trim(), created_at: new Date().toISOString() },
      ...w,
    ]);
    setWishMessage("");
    showToast("Ucapanmu terkirim. Terima kasih atas doanya.");
  };

  const quoteText =
    data.media.quote?.text ||
    adat?.quote ||
    "Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya.";
  const quoteRef = data.media.quote?.ref || adat?.quoteRef || "QS. Ar-Rum: 21";
  const greeting =
    data.media.greetingText || adat?.greeting || "Assalamu'alaikum Warahmatullahi Wabarakatuh";
  const intro =
    data.media.introText ||
    adat?.intro ||
    "Dengan memohon rahmat dan ridha Allah SWT, kami bermaksud menyelenggarakan pernikahan putra-putri kami.";
  const openingPhoto = sakinah ? "" : data.media.openingPhoto || bride.photo || groom.photo;
  const heroMedia = sakinah ? "" : data.media.heroVideo || openingPhoto;

  const personCard = (person: typeof bride, role: string) => (
    <article className={styles.personCard} data-reveal>
      {!sakinah && person.photo ? (
        <div className={styles.personPhoto}>
          <Image src={person.photo} alt={`Foto ${person.fullName || person.shortName}`} fill sizes="(max-width: 430px) 100vw, 430px" style={{ objectFit: "cover" }} />
        </div>
      ) : (
        <div className={styles.monogram} aria-hidden="true">
          {(person.shortName.trim().charAt(0) || "N").toUpperCase()}
        </div>
      )}
      <p className={styles.eyebrow}>{role}</p>
      <h3 className={styles.personName}>{person.fullName || person.shortName}</h3>
      <p className={styles.muted}>
        {person.label || (role === "Mempelai Wanita" ? "Putri dari" : "Putra dari")}
        <br />
        <strong>
          {person.parents.father}
          {person.parents.father && person.parents.mother ? " & " : ""}
          {person.parents.mother}
        </strong>
      </p>
      {person.instagram.url && (
        <a className={styles.textLink} href={person.instagram.url} target="_blank" rel="noreferrer">
          @{person.instagram.username || "instagram"}
        </a>
      )}
    </article>
  );

  const eventCard = (title: string, time: string) => (
    <article className={styles.eventCard} data-reveal>
      <p className={styles.eyebrow}>{title}</p>
      <p className={styles.eventDay}>{data.event.day}</p>
      <p className={styles.eventDate}>{data.event.displayDate}</p>
      {time && <p className={styles.muted}>{time}</p>}
      {data.event.locationName && <p className={styles.eventPlace}>{data.event.locationName}</p>}
      {data.event.locationCity && <p className={styles.muted}>{data.event.locationCity}</p>}
      {data.event.mapsUrl && (
        <a className={styles.outlineBtn} href={data.event.mapsUrl} target="_blank" rel="noreferrer">
          Lihat Lokasi
        </a>
      )}
    </article>
  );

  const paymentCard = (pay: InvitationPayment, index: number) => {
    const qrisImage = pay.images?.qrisImage || "";
    return (
      <article className={styles.giftCard} key={pay.id || index} data-reveal>
        {!sakinah && pay.images?.logo && (
          <Image src={pay.images.logo} alt={`Logo ${pay.bank}`} width={0} height={0} sizes="120px" style={{ height: 36, width: "auto", objectFit: "contain" }} />
        )}
        <h3 className={styles.giftTitle}>{pay.bank || "Amplop Digital"}</h3>
        {pay.holderName && <p className={styles.muted}>a.n. {pay.holderName}</p>}
        {pay.isQris && qrisImage ? (
          <>
            <div className={styles.qrisWrap}>
              <Image src={qrisImage} alt="Kode QRIS amplop digital" fill sizes="240px" style={{ objectFit: "contain" }} />
            </div>
            <button type="button" className={styles.outlineBtn} onClick={() => downloadQris(qrisImage)}>
              Unduh QRIS
            </button>
          </>
        ) : pay.isAddress || pay.address ? (
          <>
            <p className={styles.giftValue}>{pay.address}</p>
            {pay.address && (
              <button type="button" className={styles.outlineBtn} onClick={() => copyText(pay.address || "", "Alamat")}>
                Salin Alamat
              </button>
            )}
          </>
        ) : (
          <>
            {pay.accountNumber && <p className={styles.giftValue}>{pay.accountNumber}</p>}
            {pay.accountNumber && (
              <button type="button" className={styles.outlineBtn} onClick={() => copyText(pay.accountNumber || "", "Nomor rekening")}>
                Salin Rekening
              </button>
            )}
          </>
        )}
      </article>
    );
  };

  return (
    <div
      ref={rootRef}
      className={`${styles.root} ${sakinah ? styles.sakinah : adat ? styles[adat.className] : styles.editorial}`}
      data-nimantra-template={variant}
      data-preview={preview ? "true" : "false"}
      data-opened={opened ? "true" : "false"}
    >
      {data.media.music && !preview && (
        <audio ref={audioRef} src={data.media.music} preload="none" loop />
      )}

      {/* ── Sampul ─────────────────────────────────────────────── */}
      <section className={`${styles.cover} ${opened ? styles.coverClosed : ""}`} inert={opened} aria-hidden={opened}>
        {sakinah ? (
          <div className={styles.coverInner}>
            <svg className={styles.archOrnament} viewBox="0 0 200 260" fill="none" aria-hidden="true">
              <path d="M20 250 V110 C20 55 60 25 100 10 C140 25 180 55 180 110 V250" stroke="currentColor" strokeWidth="1.5" />
              <path d="M38 250 V116 C38 68 70 42 100 30 C130 42 162 68 162 116 V250" stroke="currentColor" strokeWidth="1" opacity="0.55" />
              <path d="M100 58 l10 18 -10 18 -10 -18 Z" stroke="currentColor" strokeWidth="1" />
            </svg>
            <p className={styles.eyebrow}>Walimatul &apos;Urs</p>
            <div className={styles.coverMonogram} aria-hidden="true">{initials(bride.shortName, groom.shortName)}</div>
            <h1 className={styles.coverNames}>{bride.shortName} &amp; {groom.shortName}</h1>
            <p className={styles.muted}>{data.event.day} · {data.event.displayDate}</p>
          </div>
        ) : adat ? (
          <div className={styles.coverInner}>
            <AdatOrnament variant={variant as AdatVariant} />
            <p className={styles.eyebrow}>{adat.coverEyebrow}</p>
            {openingPhoto ? (
              <div className={`${styles.coverPhoto} ${styles.coverPhotoArch}`}>
                <Image src={openingPhoto} alt={`Foto ${bride.shortName} dan ${groom.shortName}`} fill sizes="(max-width: 430px) 100vw, 430px" style={{ objectFit: "cover" }} priority />
              </div>
            ) : (
              <div className={styles.coverMonogram} aria-hidden="true">{initials(bride.shortName, groom.shortName)}</div>
            )}
            <h1 className={styles.coverNames}>{bride.shortName} <span className={styles.amp}>&amp;</span> {groom.shortName}</h1>
            <p className={styles.muted}>{data.event.day} · {data.event.displayDate}</p>
            <AdatOrnament variant={variant as AdatVariant} />
          </div>
        ) : (
          <div className={styles.coverInner}>
            <div className={styles.coverRule}><span>The Wedding Of</span><span>{data.event.displayDate}</span></div>
            {openingPhoto && (
              <div className={styles.coverPhoto}>
                <Image src={openingPhoto} alt={`Foto ${bride.shortName} dan ${groom.shortName}`} fill sizes="(max-width: 430px) 100vw, 430px" style={{ objectFit: "cover" }} priority />
              </div>
            )}
            <h1 className={styles.coverNames}>{bride.shortName} <span className={styles.amp}>&amp;</span> {groom.shortName}</h1>
            <p className={styles.muted}>{data.event.locationCity}</p>
          </div>
        )}
        <div className={styles.coverGuest}>
          <p className={styles.muted}>Kepada Yth. Bapak/Ibu/Saudara/i</p>
          <p className={styles.guestName}>{guestName}</p>
          <p className={styles.finePrint}>*Mohon maaf jika ada kesalahan dalam penulisan nama / gelar.</p>
          <button type="button" className={styles.primaryBtn} onClick={() => setOpened(true)}>
            Buka Undangan
          </button>
          {token && !preview && (
            <button type="button" className={styles.textLink} onClick={() => setShowQr(true)}>
              Tampilkan QR Check-in
            </button>
          )}
        </div>
      </section>

      {/* ── Isi undangan ───────────────────────────────────────── */}
      <main className={styles.main} inert={!opened}>
        <header className={styles.hero}>
          {sakinah ? (
            <>
              <p className={styles.eyebrow}>Bismillahirrahmanirrahim</p>
              <div className={styles.coverMonogram} aria-hidden="true">{initials(bride.shortName, groom.shortName)}</div>
              <h2 className={styles.heroNames}>{bride.shortName} &amp; {groom.shortName}</h2>
              <p className={styles.muted}>{data.event.day} · {data.event.displayDate} · {data.event.locationCity}</p>
            </>
          ) : (
            <>
              {adat && <AdatOrnament variant={variant as AdatVariant} />}
              <p className={styles.eyebrow}>{adat ? adat.coverEyebrow : "The Wedding Of"}</p>
              <h2 className={styles.heroNames}>{bride.shortName} <span className={styles.amp}>&amp;</span> {groom.shortName}</h2>
              {heroMedia && (
                <div className={styles.heroPhoto}>
                  {isVideoUrl(heroMedia) ? (
                    <video
                      ref={heroVideoRef}
                      src={heroMedia}
                      poster={openingPhoto || undefined}
                      muted
                      loop
                      playsInline
                      preload={preview ? "none" : "metadata"}
                      className={styles.heroVideo}
                    />
                  ) : (
                    <Image src={heroMedia} alt={`Foto ${bride.shortName} dan ${groom.shortName}`} fill sizes="(max-width: 430px) 100vw, 430px" style={{ objectFit: "cover" }} />
                  )}
                </div>
              )}
              <p className={styles.muted}>{data.event.day} · {data.event.displayDate}</p>
            </>
          )}
          <div className={styles.countdown} role="timer" aria-label="Hitung mundur acara">
            {([
              [parts.days, "Hari"],
              [parts.hours, "Jam"],
              [parts.mins, "Menit"],
              [parts.secs, "Detik"],
            ] as const).map(([value, label]) => (
              <div className={styles.countCell} key={label}>
                <strong>{value}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
          <a className={styles.outlineBtn} href={calendarUrl} target="_blank" rel="noreferrer">
            Save the Date
          </a>
        </header>

        <section className={styles.section} data-reveal>
          <p className={styles.quote}>“{quoteText}”</p>
          <p className={styles.eyebrow}>{quoteRef}</p>
        </section>

        <section className={styles.section}>
          <p className={styles.greeting}>{greeting}</p>
          <p className={styles.muted}>{intro}</p>
          <div className={styles.personGrid}>
            {personCard(bride, "Mempelai Wanita")}
            <div className={styles.ampDivider} aria-hidden="true">&amp;</div>
            {personCard(groom, "Mempelai Pria")}
          </div>
        </section>

        <section className={styles.section}>
          <p className={styles.eyebrow}>Waktu &amp; Tempat</p>
          <h2 className={styles.sectionTitle}>Rangkaian Acara</h2>
          <div className={styles.eventGrid}>
            {eventCard(adat ? adat.eventTitles[0] : sakinah ? "Akad Nikah" : "Akad", data.event.akad.time)}
            {eventCard(adat ? adat.eventTitles[1] : sakinah ? "Walimah / Resepsi" : "Resepsi", data.event.resepsi.time)}
          </div>
          {data.event.livestream.url && (
            <div className={styles.liveCard} data-reveal>
              <p className={styles.eyebrow}>Siaran Langsung</p>
              {data.event.livestream.time && <p className={styles.muted}>{data.event.livestream.time}</p>}
              <a className={styles.primaryBtn} href={data.event.livestream.url} target="_blank" rel="noreferrer">
                Tonton di Sini
              </a>
            </div>
          )}
        </section>

        {data.media.story.length > 0 && (
          <section className={styles.section}>
            <p className={styles.eyebrow}>Kisah Kami</p>
            <h2 className={styles.sectionTitle}>Perjalanan Menuju Hari Bahagia</h2>
            <div className={styles.storyList}>
              {data.media.story.map((item, i) => (
                <article className={styles.storyCard} key={i} data-reveal>
                  {!sakinah && item.src && (
                    <div className={styles.storyPhoto}>
                      <Image src={item.src} alt={item.title || "Kisah kami"} fill sizes="(max-width: 430px) 100vw, 430px" style={{ objectFit: "cover" }} />
                    </div>
                  )}
                  {item.year && <p className={styles.eyebrow}>{item.year}</p>}
                  {item.title && <h3 className={styles.storyTitle}>{item.title}</h3>}
                  {item.subtitle && <p className={styles.muted}>{item.subtitle}</p>}
                </article>
              ))}
            </div>
          </section>
        )}

        {!sakinah && (data.media.gallery.length > 0 || data.media.galleryVideo) && (
          <section className={styles.section}>
            <p className={styles.eyebrow}>Galeri</p>
            <h2 className={styles.sectionTitle}>Momen Kami</h2>
            {data.media.galleryVideo && (
              <video
                src={data.media.galleryVideo}
                controls
                playsInline
                preload={preview ? "none" : "metadata"}
                poster={openingPhoto || undefined}
                className={styles.galleryVideo}
              />
            )}
            <div className={styles.galleryGrid}>
              {data.media.gallery.map((item, i) => (
                <button
                  type="button"
                  key={`${item.src}-${i}`}
                  className={`${styles.galleryItem} ${item.isLandscape ? styles.galleryWide : ""}`}
                  onClick={() => setLightbox(item.src)}
                  aria-label={`Perbesar foto galeri ${i + 1}`}
                >
                  <Image src={item.src} alt="" fill sizes="(max-width: 430px) 50vw, 215px" style={{ objectFit: "cover" }} />
                </button>
              ))}
            </div>
          </section>
        )}

        {data.payment.length > 0 && (
          <section className={styles.section}>
            <p className={styles.eyebrow}>Amplop Digital</p>
            <h2 className={styles.sectionTitle}>Tanda Kasih</h2>
            <p className={styles.muted}>
              Doa restu Anda adalah hadiah terindah. Bila berkenan memberi tanda kasih, tersedia
              pilihan berikut.
            </p>
            <div className={styles.giftGrid}>{data.payment.map(paymentCard)}</div>
          </section>
        )}

        <section className={styles.section}>
          <p className={styles.eyebrow}>RSVP</p>
          <h2 className={styles.sectionTitle}>Konfirmasi Kehadiran</h2>
          <p className={styles.muted}>{stats.hadir} tamu hadir · {stats.tidak} berhalangan</p>
          <form className={styles.form} onSubmit={submitRsvp}>
            <label>
              Nama
              <input value={rsvpName} onChange={(e) => setRsvpName(e.target.value)} placeholder="Nama Anda" autoComplete="name" />
            </label>
            <div className={styles.choiceRow} role="radiogroup" aria-label="Kehadiran">
              {(["Hadir", "Tidak Hadir"] as const).map((option) => (
                <button
                  type="button"
                  key={option}
                  role="radio"
                  aria-checked={attendance === option}
                  className={`${styles.choice} ${attendance === option ? styles.choiceActive : ""}`}
                  onClick={() => setAttendance(option)}
                >
                  {option}
                </button>
              ))}
            </div>
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className={styles.honeypot} />
            <button type="submit" className={styles.primaryBtn} disabled={submitting === "rsvp"}>
              {submitting === "rsvp" ? "Mengirim…" : "Kirim Konfirmasi"}
            </button>
          </form>
        </section>

        <section className={styles.section}>
          <p className={styles.eyebrow}>Ucapan &amp; Doa</p>
          <h2 className={styles.sectionTitle}>Kirim Ucapan</h2>
          <form className={styles.form} onSubmit={submitWish}>
            <label>
              Nama
              <input value={wishName} onChange={(e) => setWishName(e.target.value)} placeholder="Nama Anda" autoComplete="name" />
            </label>
            <label>
              Ucapan
              <textarea value={wishMessage} onChange={(e) => setWishMessage(e.target.value)} placeholder="Tulis doa terbaik untuk kedua mempelai…" rows={4} maxLength={500} />
            </label>
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className={styles.honeypot} />
            <button type="submit" className={styles.primaryBtn} disabled={submitting === "wish"}>
              {submitting === "wish" ? "Mengirim…" : "Kirim Ucapan"}
            </button>
          </form>
          <div className={styles.wishList}>
            {wishes.map((wish) => (
              <article className={styles.wishCard} key={wish.id}>
                <div className={styles.wishAvatar} aria-hidden="true">
                  {(wish.name.trim().charAt(0) || "T").toUpperCase()}
                </div>
                <div>
                  <strong>{wish.name}</strong>
                  <p className={styles.muted}>{wish.message}</p>
                </div>
              </article>
            ))}
            {wishes.length === 0 && <p className={styles.muted}>Belum ada ucapan. Jadilah yang pertama memberi doa.</p>}
          </div>
        </section>

        <footer className={styles.closing}>
          {adat && <AdatOrnament variant={variant as AdatVariant} />}
          <p className={styles.muted}>
            Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i
            berkenan hadir dan memberikan doa restu.
          </p>
          <p className={styles.eyebrow}>Kami yang berbahagia</p>
          <p className={styles.closingNames}>{bride.shortName} &amp; {groom.shortName}</p>
          <p className={styles.finePrint}>Undangan digital oleh Nimantra</p>
        </footer>
      </main>

      {data.media.music && !preview && opened && (
        <button
          type="button"
          className={`${styles.fab} ${playing ? styles.fabSpinning : ""}`}
          onClick={toggleMusic}
          aria-label={playing ? "Jeda musik" : "Putar musik"}
          aria-pressed={playing}
        >
          ♪
        </button>
      )}
      {token && !preview && opened && (
        <button type="button" className={`${styles.fab} ${styles.fabQr}`} onClick={() => setShowQr(true)} aria-label="Tampilkan QR check-in">
          QR
        </button>
      )}

      {showQr && token && (
        <div className={styles.modalBackdrop} onClick={() => setShowQr(false)}>
          <div className={styles.qrModal} role="dialog" aria-modal="true" aria-label="Kartu QR check-in" onClick={(e) => e.stopPropagation()}>
            <div className={styles.qrCard} ref={qrCardRef}>
              <p className={styles.eyebrow}>Check-in Tamu</p>
              <p className={styles.closingNames}>{bride.shortName} &amp; {groom.shortName}</p>
              <p className={styles.muted}>{data.event.displayDate} · {data.event.locationName}</p>
              <div className={styles.qrCode}>
                <QRCodeSVG value={token} size={180} />
              </div>
              <p className={styles.guestName}>{guestName}</p>
            </div>
            <button type="button" className={styles.primaryBtn} onClick={downloadQrCard} disabled={exporting}>
              {exporting ? "Menyiapkan…" : "Unduh Kartu QR"}
            </button>
            <button type="button" className={styles.textLink} onClick={() => setShowQr(false)}>
              Tutup
            </button>
          </div>
        </div>
      )}

      {lightbox && (
        <div className={styles.modalBackdrop} onClick={() => setLightbox("")} role="dialog" aria-modal="true" aria-label="Foto galeri">
          <div className={styles.lightboxImg}>
            <Image src={lightbox} alt="Foto galeri diperbesar" fill sizes="(max-width: 430px) 100vw, 430px" style={{ objectFit: "contain" }} />
          </div>
          <button type="button" className={styles.lightboxClose} aria-label="Tutup foto">×</button>
        </div>
      )}

      {toast && (
        <div className={styles.toast} data-nimantra-toast role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
