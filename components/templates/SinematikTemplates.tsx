"use client";

/**
 * Lima template kategori Sinematik Video (keputusan user 2026-12-29):
 * Lengkung Krem, Kelabu Bokeh, Atelier Zaitun, Galeri Monokrom, dan
 * Panggung Noir. Struktur section dan slot data sama persis V1/V4
 * (cover terkunci -> hero video + countdown -> doa -> salam & profil
 * -> kisah -> waktu & tempat + mini kalender -> live streaming ->
 * galeri video + grid -> amplop -> RSVP & ucapan -> penutup), video
 * hero dan video galeri tampil seperti V1/V4. Yang berbeda per tema
 * adalah komposisi cover/hero, palet, suara font, bentuk foto/kartu,
 * bentuk tombol, dan karakter animasi pembuka sesuai plan
 * plan-5-tema-gaya-referensi-v1v4.md; aset/ornamen dibuat sendiri.
 *
 * Perilaku tamu (musik, countdown, RSVP/ucapan server, salin rekening,
 * unduh QRIS, lightbox) hidup sekali di komponen ini untuk kelimanya.
 * Preview katalog/admin: inert, tanpa fetch/submit/musik/scroll-lock.
 * Demo publik berperilaku seperti tamu untuk musik: trek demo sama
 * seperti template lain, mulai setelah Buka Undangan, tombol jeda.
 */

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import BrandLogo from "@/components/BrandLogo";
import CoupleLogo from "@/components/CoupleLogo";
import {
  fetchGuestWishes,
  submitGuestRsvp,
  submitGuestWish,
  type GuestWish,
} from "@/lib/guest-client";
import {
  buildMiniCalendar,
  googleCalendarUrl,
  parseWeddingDate,
  withInvitationDefaults,
} from "@/lib/event-date";
import type {
  InvitationData,
  InvitationPayment,
  TemplateProps,
} from "@/lib/invitation-data";
import { resolveInvitationCopy } from "@/lib/religious-presets";
import { UNIFORM_SECTION_TITLES } from "@/lib/templates";
import styles from "./sinematik.module.css";

export type SinematikVariant =
  | "lengkung-krem"
  | "kelabu-bokeh"
  | "atelier-zaitun"
  | "galeri-monokrom"
  | "panggung-noir";

const VARIANT_CLASS: Record<SinematikVariant, string> = {
  "lengkung-krem": styles.lengkung,
  "kelabu-bokeh": styles.bokeh,
  "atelier-zaitun": styles.atelier,
  "galeri-monokrom": styles.galeri,
  "panggung-noir": styles.noir,
};

const PREVIEW_WISHES: GuestWish[] = [
  {
    id: "preview-1",
    name: "Keluarga Contoh",
    message: "Selamat berbahagia, semoga lancar sampai hari H.",
    created_at: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "preview-2",
    name: "Sahabat Contoh",
    message: "Barakallah, sampai jumpa di hari bahagia kalian.",
    created_at: "2026-01-01T00:00:00.000Z",
  },
];

function isVideoUrl(url?: string): boolean {
  return /\.(mp4|webm|mov)(\?|$)/i.test(url || "");
}

function useCountdown(data: InvitationData, enabled: boolean) {
  const target = useMemo(
    () => parseWeddingDate(data.event.date, data.event.akad.time),
    [data.event.date, data.event.akad.time]
  );
  const [parts, setParts] = useState({ days: "00", hours: "00", mins: "00", secs: "00" });
  useEffect(() => {
    if (!enabled) return;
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
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [target, enabled]);
  return { target, parts };
}

/** Ornamen orisinal per tema: lengkung, bokeh, daun zaitun, bingkai, ampersand. */
function ThemeOrnament({ variant, className }: { variant: SinematikVariant; className?: string }) {
  if (variant === "lengkung-krem") {
    return (
      <svg className={className} viewBox="0 0 120 36" fill="none" aria-hidden="true" width="120" height="36">
        <path d="M6 32 V20 a10 10 0 0 1 20 0 V32 M46 32 V14 a14 14 0 0 1 28 0 V32 M94 32 V20 a10 10 0 0 1 20 0 V32" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="60" cy="8" r="2.4" fill="currentColor" />
      </svg>
    );
  }
  if (variant === "kelabu-bokeh") {
    return (
      <svg className={className} viewBox="0 0 120 36" fill="none" aria-hidden="true" width="120" height="36">
        <circle cx="18" cy="20" r="7" fill="currentColor" opacity="0.35" />
        <circle cx="42" cy="12" r="4" fill="currentColor" opacity="0.55" />
        <circle cx="62" cy="22" r="9" fill="currentColor" opacity="0.25" />
        <circle cx="88" cy="11" r="5" fill="currentColor" opacity="0.5" />
        <circle cx="106" cy="24" r="3" fill="currentColor" opacity="0.65" />
      </svg>
    );
  }
  if (variant === "atelier-zaitun") {
    return (
      <svg className={className} viewBox="0 0 120 36" fill="none" aria-hidden="true" width="120" height="36">
        <path d="M8 28 C40 10 80 10 112 28" stroke="currentColor" strokeWidth="1.4" />
        {[26, 46, 66, 86].map((x, i) => (
          <path key={x} d={`M${x} ${22 - i} q6 -12 16 -13 q-2 11 -13 15`} stroke="currentColor" strokeWidth="1.3" fill="none" />
        ))}
      </svg>
    );
  }
  if (variant === "galeri-monokrom") {
    return (
      <svg className={className} viewBox="0 0 120 36" fill="none" aria-hidden="true" width="120" height="36">
        <rect x="8" y="6" width="30" height="24" stroke="currentColor" strokeWidth="1.4" />
        <rect x="45" y="6" width="30" height="24" stroke="currentColor" strokeWidth="1.4" opacity="0.6" />
        <rect x="82" y="6" width="30" height="24" stroke="currentColor" strokeWidth="1.4" opacity="0.35" />
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="0 0 120 36" fill="none" aria-hidden="true" width="120" height="36">
      <path d="M4 18 H44 M76 18 H116" stroke="currentColor" strokeWidth="1" />
      <text x="60" y="27" textAnchor="middle" fontSize="26" fill="currentColor" fontStyle="italic">&amp;</text>
    </svg>
  );
}

export function SinematikTemplate({
  variant,
  data: rawData,
  slug,
  preview = false,
  demo = false,
  previewOpened,
  onPreviewOpenedChange,
  coverOnly = false,
}: TemplateProps & { variant: SinematikVariant }) {
  const data = useMemo(() => withInvitationDefaults(rawData), [rawData]);
  const { bride, groom } = data.couple;
  const titles = UNIFORM_SECTION_TITLES;
  const copy = useMemo(
    () =>
      resolveInvitationCopy(data, {
        coverEyebrow: "The Wedding Of",
        eventTitles: ["Akad Nikah", "Resepsi"],
      }),
    [data]
  );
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
  const [playing, setPlaying] = useState(false);
  const [lightbox, setLightbox] = useState("");
  const [toast, setToast] = useState("");
  const [wishes, setWishes] = useState<GuestWish[]>(preview ? PREVIEW_WISHES : []);
  const [stats, setStats] = useState(preview ? { hadir: 12, tidak: 3 } : { hadir: 0, tidak: 0 });
  const [rsvpName, setRsvpName] = useState("");
  const [attendance, setAttendance] = useState<"Hadir" | "Tidak Hadir">("Hadir");
  const [wishMessage, setWishMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [carousel, setCarousel] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const heroVideoRef = useRef<HTMLVideoElement>(null);
  const { target, parts } = useCountdown(data, !coverOnly);
  const miniCalendar = buildMiniCalendar(data.event.date);
  const calendarUrl = googleCalendarUrl({
    title: `Pernikahan ${bride.shortName} & ${groom.shortName}`,
    start: target,
    location: [data.event.locationName, data.event.locationCity].filter(Boolean).join(", "),
    details: "Undangan pernikahan digital Ulemika",
  });
  const coverPhoto = data.media.openingPhoto || bride.photo || groom.photo || "";
  const heroIsVideo = isVideoUrl(data.media.heroVideo);
  const galleryIsVideo = isVideoUrl(data.media.galleryVideo);
  const showFixedBg = !preview || demo;
  // Demo memakai preview=true + demo=true. Gerbang musik harus sama
  // seperti InvitationEngine (!preview || demo); gerbang lama
  // (!preview saja) membuat audio tidak pernah dirender di demo,
  // sehingga 5 tema ini senyap walau data demo punya trek musik.
  const canPlayMusic = Boolean(data.media.music) && (!preview || demo) && !coverOnly;
  const carouselPhotos = data.media.gallery.slice(0, 5);

  useEffect(() => {
    if (preview || coverOnly) return;
    const params = new URLSearchParams(window.location.search);
    const name = (params.get("to") || params.get("tamu") || params.get("guest") || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60);
    if (name) {
      setGuestName(name);
      setRsvpName(name);
    }
  }, [preview, coverOnly]);

  // Cover terkunci: scroll halaman dikunci sampai Buka Undangan
  // ditekan (permukaan tamu/demo; preview katalog/admin tidak).
  useEffect(() => {
    if (preview && !demo) return;
    if (coverOnly) return;
    const prev = document.body.style.overflow;
    if (!opened) document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [opened, preview, demo, coverOnly]);

  useEffect(() => {
    if (preview || coverOnly || !opened) return;
    let cancelled = false;
    (async () => {
      const result = await fetchGuestWishes(slug);
      if (cancelled) return;
      setWishes(result.wishes);
      setStats({ hadir: result.stats.hadir, tidak: result.stats.tidakHadir });
    })();
    return () => {
      cancelled = true;
    };
  }, [preview, coverOnly, slug, opened]);

  // Reveal elemen per elemen pola V1/V4.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || coverOnly) return;
    const els = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (typeof IntersectionObserver === "undefined") {
      els.forEach((el) => el.classList.add(styles.revealed));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add(styles.revealed);
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [coverOnly, opened]);

  // Carousel hero Galeri Monokrom: auto-geser, berhenti saat tab
  // tersembunyi atau reduced-motion.
  useEffect(() => {
    if (variant !== "galeri-monokrom" || !opened || carouselPhotos.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      if (!document.hidden) setCarousel((c) => (c + 1) % carouselPhotos.length);
    }, 3500);
    return () => window.clearInterval(id);
  }, [variant, opened, carouselPhotos.length]);

  // Musik mulai hanya setelah cover dibuka, pola template lain.
  // handleOpen juga memutar langsung dalam gestur klik yang sama;
  // effect ini menutup jalur opened yang dikendalikan dari luar.
  useEffect(() => {
    if (!canPlayMusic || !opened) return;
    audioRef.current?.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  }, [canPlayMusic, opened, data.media.music]);

  useEffect(() => {
    if (!canPlayMusic) return;
    const onVisibility = () => {
      const audio = audioRef.current;
      if (!audio) return;
      if (document.hidden && !audio.paused) audio.pause();
      else if (!document.hidden && opened && playing) audio.play().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [canPlayMusic, opened, playing]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 4200);
  }, []);

  const handleOpen = () => {
    setOpened(true);
    if (canPlayMusic) {
      audioRef.current?.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
    if (heroIsVideo) heroVideoRef.current?.play().catch(() => {});
  };

  const toggleMusic = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) audio.play().then(() => setPlaying(true)).catch(() => {});
    else {
      audio.pause();
      setPlaying(false);
    }
  };

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showToast(`${label} tersalin.`);
    } catch {
      showToast(`${label}: ${value}`);
    }
  };

  const downloadQris = async (url: string) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = "qris-ulemika";
      a.click();
      URL.revokeObjectURL(objectUrl);
    } catch {
      window.open(url, "_blank", "noreferrer");
    }
  };

  const submitRsvpAndWish = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (preview) {
      showToast("Mode contoh: RSVP & ucapan tidak dikirim.");
      return;
    }
    const name = rsvpName.trim();
    if (!name) {
      showToast("Isi nama terlebih dahulu.");
      return;
    }
    setSubmitting(true);
    const rsvp = await submitGuestRsvp({ name, attendance, slug }, event);
    let wishError = "";
    if (wishMessage.trim()) {
      const wish = await submitGuestWish({ name, message: wishMessage.trim(), slug }, event);
      wishError = wish.error?.message || "";
    }
    setSubmitting(false);
    if (rsvp.error || wishError) {
      showToast("Gagal mengirim, coba lagi sebentar.");
      return;
    }
    showToast("Terima kasih, konfirmasi & ucapan terkirim.");
    setWishMessage("");
    const result = await fetchGuestWishes(slug, { fresh: true });
    setWishes(result.wishes);
    setStats({ hadir: result.stats.hadir, tidak: result.stats.tidakHadir });
  };

  const sectionHead = (index: string, eyebrow: string, title: string) => (
    <div className={styles.sectionHead} data-reveal>
      {variant === "atelier-zaitun" ? (
        <p className={styles.sectionNumber}>{index} / {eyebrow}</p>
      ) : (
        <p className={styles.eyebrow}>{eyebrow}</p>
      )}
      <h2 className={styles.sectionTitle}>{title}</h2>
      <ThemeOrnament variant={variant} className={styles.ornament} />
    </div>
  );

  const countdownCells = (
    [
      [parts.days, "Hari"],
      [parts.hours, "Jam"],
      [parts.mins, "Menit"],
      [parts.secs, "Detik"],
    ] as const
  ).map(([value, label]) => (
    <div className={styles.countCell} key={label}>
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  ));

  const cover = (
    <section
      className={`${styles.cover} ${opened ? styles.coverOpened : ""}`}
      aria-label="Sampul undangan"
      aria-hidden={opened}
      inert={opened}
    >
      {variant === "kelabu-bokeh" || variant === "panggung-noir" ? (
        coverPhoto ? (
          <div className={styles.coverBg} aria-hidden="true">
            <Image src={coverPhoto} alt="" fill sizes="430px" style={{ objectFit: "cover" }} priority={!preview} />
          </div>
        ) : null
      ) : null}
      {variant === "kelabu-bokeh" ? (
        <div className={styles.bokehField} aria-hidden="true">
          {Array.from({ length: 18 }).map((_, i) => (
            <span key={i} style={{ left: `${(i * 53) % 96}%`, animationDelay: `${(i % 9) * 1.7}s`, width: 6 + (i % 5) * 5, height: 6 + (i % 5) * 5 }} />
          ))}
        </div>
      ) : null}
      {variant === "panggung-noir" ? <span className={styles.giantAmp} aria-hidden="true">&amp;</span> : null}
      <div className={styles.coverInner}>
        <p className={styles.coverLogo}>
          <CoupleLogo logo={data.media.logo} mode={data.media.logoMode} groomName={groom.shortName} brideName={bride.shortName} theme={variant} height={52} />
        </p>
        <p className={styles.eyebrow}>{copy.coverEyebrow || "The Wedding Of"}</p>
        {variant === "lengkung-krem" || variant === "galeri-monokrom" || variant === "atelier-zaitun" ? (
          coverPhoto ? (
            <div className={styles.coverPhoto}>
              <Image src={coverPhoto} alt={`Foto ${bride.shortName} dan ${groom.shortName}`} fill sizes="430px" style={{ objectFit: "cover" }} priority={!preview} />
            </div>
          ) : null
        ) : null}
        <h1 className={styles.coverNames}>
          {groom.shortName} <span className={styles.coverAmp}>&amp;</span> {bride.shortName}
        </h1>
        <p className={styles.coverDate}>{data.event.day}, {data.event.displayDate}</p>
        {variant === "kelabu-bokeh" ? (
          <div className={styles.countdown} role="timer" aria-label="Hitung mundur acara">{countdownCells}</div>
        ) : null}
        <p className={styles.guestLabel}>Kepada Yth. Bapak/Ibu/Saudara/i</p>
        <p className={styles.guestName}>{guestName}</p>
        <button type="button" className={styles.openBtn} onClick={handleOpen}>
          Buka Undangan
        </button>
      </div>
    </section>
  );

  if (coverOnly) {
    return (
      <div ref={rootRef} className={`${styles.root} ${VARIANT_CLASS[variant]}`} data-nimantra-template={variant}>
        {cover}
      </div>
    );
  }

  const renderPerson = (person: typeof bride, role: string) => (
    <article className={styles.panel} data-reveal>
      {person.photo ? (
        <div className={styles.personPhoto}>
          <Image src={person.photo} alt={`Foto ${person.fullName || person.shortName}`} fill sizes="430px" style={{ objectFit: "cover" }} />
        </div>
      ) : (
        <div className={styles.monogramDisc} aria-hidden="true">
          {(person.shortName.trim().charAt(0) || "N").toUpperCase()}
        </div>
      )}
      <p className={styles.eyebrow}>{role}</p>
      <h3 className={styles.personName}>{person.fullName || person.shortName}</h3>
      <p className={styles.copy}>
        {person.label || (role === "Mempelai Wanita" ? "Putri dari" : "Putra dari")}
        <br />
        <strong>
          {person.parents.father}
          {person.parents.father && person.parents.mother ? " & " : ""}
          {person.parents.mother}
        </strong>
      </p>
      {person.instagram.url ? (
        <a className={styles.pillBtn} href={person.instagram.url} target="_blank" rel="noreferrer">
          @{person.instagram.username || "instagram"}
        </a>
      ) : null}
    </article>
  );

  const renderEvent = (title: string, time: string) => (
    <article className={styles.panel} data-reveal>
      <p className={styles.eyebrow}>{title}</p>
      <p className={styles.eventDay}>{data.event.day}</p>
      <p className={styles.eventDate}>{data.event.displayDate}</p>
      {time ? <p className={styles.copy}>Pukul {time}</p> : null}
      {data.event.locationName ? <p className={styles.copy}><strong>{data.event.locationName}</strong></p> : null}
      {data.event.locationCity ? <p className={styles.copy}>{data.event.locationCity}</p> : null}
      {data.event.mapsUrl ? (
        <a className={styles.pillBtn} href={data.event.mapsUrl} target="_blank" rel="noreferrer">Lihat Lokasi</a>
      ) : null}
    </article>
  );

  const renderPayment = (pay: InvitationPayment, index: number) => {
    const qrisImage = pay.images?.qrisImage || "";
    return (
      <article className={styles.panel} key={pay.id || index} data-reveal>
        {pay.images?.logo ? (
          <Image src={pay.images.logo} alt={`Logo ${pay.bank}`} width={0} height={0} sizes="120px" style={{ height: 34, width: "auto", objectFit: "contain" }} />
        ) : null}
        <h3 className={styles.giftTitle}>{pay.bank || "Amplop Digital"}</h3>
        {pay.holderName ? <p className={styles.copy}>a.n. {pay.holderName}</p> : null}
        {pay.isQris && qrisImage ? (
          <>
            <div className={styles.qrisWrap}>
              <Image src={qrisImage} alt="Kode QRIS amplop digital" fill sizes="240px" style={{ objectFit: "contain" }} />
            </div>
            <button type="button" className={styles.pillBtn} onClick={() => downloadQris(qrisImage)}>Unduh QRIS</button>
          </>
        ) : pay.isAddress || pay.address ? (
          <>
            <p className={styles.copy}>{pay.address}</p>
            {pay.address ? (
              <button type="button" className={styles.pillBtn} onClick={() => copyText(pay.address || "", "Alamat")}>Salin Alamat</button>
            ) : null}
          </>
        ) : (
          <>
            {pay.accountNumber ? <p className={styles.giftValue}>{pay.accountNumber}</p> : null}
            {pay.accountNumber ? (
              <button type="button" className={styles.pillBtn} onClick={() => copyText(pay.accountNumber || "", "Nomor rekening")}>Salin Rekening</button>
            ) : null}
          </>
        )}
      </article>
    );
  };

  return (
    <div ref={rootRef} className={`${styles.root} ${VARIANT_CLASS[variant]}`} data-nimantra-template={variant}>
      {cover}
      {showFixedBg && (heroIsVideo || coverPhoto) ? (
        <div className={styles.fixedBgVideo} aria-hidden="true">
          {heroIsVideo ? (
            <video
              ref={heroVideoRef}
              className={styles.fixedBgMedia}
              src={data.media.heroVideo}
              muted
              loop
              playsInline
              preload="none"
              poster={coverPhoto || undefined}
            />
          ) : (
            <Image src={coverPhoto} alt="" fill sizes="430px" style={{ objectFit: "cover" }} />
          )}
          <div className={styles.fixedBgOverlay} />
        </div>
      ) : null}
      <main className={styles.body} inert={!opened}>
        {/* 1. Hero + countdown */}
        <header className={styles.hero}>
          {heroIsVideo && showFixedBg ? null : (
          <div className={styles.heroMedia}>
            {variant === "galeri-monokrom" && carouselPhotos.length > 1 ? (
              <>
                {carouselPhotos.map((photo, i) => (
                  <div key={photo.src + i} className={`${styles.carouselSlide} ${i === carousel ? styles.carouselActive : ""}`} aria-hidden={i !== carousel}>
                    <Image src={photo.src} alt="" fill sizes="430px" style={{ objectFit: "cover" }} />
                  </div>
                ))}
                <div className={styles.carouselDots} aria-hidden="true">
                  {carouselPhotos.map((_, i) => (
                    <span key={i} className={i === carousel ? styles.dotActive : ""} />
                  ))}
                </div>
              </>
            ) : coverPhoto ? (
              <Image src={coverPhoto} alt={`Foto ${bride.shortName} dan ${groom.shortName}`} fill sizes="430px" style={{ objectFit: "cover" }} />
            ) : null}
          </div>
          )}
          <p className={styles.heroLogo}>
            <CoupleLogo logo={data.media.logo} mode={data.media.logoMode} groomName={groom.shortName} brideName={bride.shortName} theme={variant} height={56} color={variant === "kelabu-bokeh" || variant === "atelier-zaitun" || variant === "panggung-noir" ? "#ffffff" : undefined} />
          </p>
          <p className={styles.eyebrow}>{copy.coverEyebrow || "The Wedding Of"}</p>
          <h2 className={styles.heroNames}>{groom.shortName} &amp; {bride.shortName}</h2>
          <p className={styles.coverDate}>{data.event.day}, {data.event.displayDate}</p>
          <div className={styles.countdown} role="timer" aria-label="Hitung mundur acara">{countdownCells}</div>
          <a className={styles.pillBtn} href={calendarUrl} target="_blank" rel="noreferrer">Save the Date</a>
        </header>

        {/* 2. Doa / kutipan */}
        <section className={styles.section}>
          {sectionHead("01", "Doa & Kutipan", "Ayat Suci")}
          <div className={styles.panel} data-reveal>
            {data.media.quote?.background ? (
              <div className={styles.quoteBg} aria-hidden="true">
                <Image src={data.media.quote.background} alt="" fill sizes="430px" style={{ objectFit: "cover" }} />
              </div>
            ) : null}
            <p className={styles.quoteText}>{copy.quoteText}</p>
            {copy.quoteRef ? <p className={styles.eyebrow}>{copy.quoteRef}</p> : null}
          </div>
        </section>

        {/* 3. Salam & profil */}
        <section className={styles.section}>
          {sectionHead("02", titles.couple[0], titles.couple[1])}
          <p className={styles.greeting} data-reveal>{copy.greeting}</p>
          <p className={styles.copy} data-reveal>{copy.intro}</p>
          {renderPerson(groom, "Mempelai Pria")}
          <p className={styles.fusedAmp} aria-hidden="true">&amp;</p>
          {renderPerson(bride, "Mempelai Wanita")}
        </section>

        {/* 4. Kisah cinta */}
        {data.media.story.length ? (
          <section className={styles.section}>
            {sectionHead("03", titles.story[0], titles.story[1])}
            {data.media.story.map((item, i) => (
              <article className={styles.panel} key={i} data-reveal>
                {item.src ? (
                  <div className={styles.storyPhoto}>
                    <Image src={item.src} alt="" fill sizes="430px" style={{ objectFit: "cover" }} />
                  </div>
                ) : null}
                {item.year || item.title ? (
                  <p className={styles.storyDate}>{[item.year, item.title].filter(Boolean).join(" — ")}</p>
                ) : null}
                <p className={styles.copy}>{item.subtitle}</p>
              </article>
            ))}
          </section>
        ) : null}

        {/* 5. Waktu & tempat + mini kalender */}
        <section className={styles.section}>
          {sectionHead("04", titles.events[0], titles.events[1])}
          {renderEvent(copy.eventTitles[0], data.event.akad.time)}
          {renderEvent(copy.eventTitles[1], data.event.resepsi.time)}
          {miniCalendar ? (
            <div className={styles.panel} data-reveal>
              <p className={styles.eyebrow}>{titles.calendar[0]}</p>
              <h3 className={styles.giftTitle}>{titles.calendar[1]}</h3>
              <p className={styles.copy}>{miniCalendar.monthName} {miniCalendar.year}</p>
              <div className={styles.miniCal} aria-label={`Kalender ${miniCalendar.monthName} ${miniCalendar.year}, hari acara tanggal ${miniCalendar.day}`}>
                {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => (
                  <span key={d} className={styles.miniCalHead}>{d}</span>
                ))}
                {miniCalendar.cells.map((cell, i) => (
                  <span key={i} className={cell === miniCalendar.day ? styles.miniCalActive : ""}>
                    {cell || ""}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        {/* 6. Live streaming */}
        {data.event.livestream.url ? (
          <section className={styles.section}>
            {sectionHead("05", titles.livestream[0], titles.livestream[1])}
            <div className={styles.panel} data-reveal>
              <p className={styles.copy}>{data.event.livestream.time}</p>
              <a className={styles.pillBtn} href={data.event.livestream.url} target="_blank" rel="noreferrer">
                Saksikan Live Streaming
              </a>
            </div>
          </section>
        ) : null}

        {/* 7. Galeri: video + grid V1 */}
        {galleryIsVideo || data.media.gallery.length ? (
          <section className={styles.section}>
            {sectionHead("06", titles.gallery[0], titles.gallery[1])}
            {galleryIsVideo ? (
              <div className={styles.galleryVideo} data-reveal>
                <video src={data.media.galleryVideo} controls playsInline preload="none" poster={coverPhoto || undefined} />
              </div>
            ) : null}
            <div className={styles.galleryGrid}>
              {data.media.gallery.map((photo, i) => (
                <button
                  key={photo.src + i}
                  type="button"
                  className={`${styles.galleryItem} ${photo.isLandscape ? styles.galleryWide : ""}`}
                  onClick={() => setLightbox(photo.src)}
                  aria-label={`Perbesar foto galeri ${i + 1}`}
                  data-reveal
                >
                  <Image src={photo.src} alt="" fill sizes="215px" style={{ objectFit: "cover" }} />
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {/* 8. Amplop digital */}
        {data.payment.length ? (
          <section className={styles.section}>
            {sectionHead("07", titles.gift[0], titles.gift[1])}
            <p className={styles.copy} data-reveal>
              Doa restu Anda adalah hadiah terindah. Bila berkenan memberi tanda kasih, kami sediakan amplop digital berikut.
            </p>
            {data.payment.map(renderPayment)}
          </section>
        ) : null}

        {/* 9. RSVP & ucapan */}
        <section className={styles.section}>
          {sectionHead("08", titles.rsvp[0], titles.rsvp[1])}
          <p className={styles.copy} data-reveal>
            {stats.hadir} tamu akan hadir · {stats.tidak} berhalangan
          </p>
          <form className={styles.panel} onSubmit={submitRsvpAndWish} data-reveal>
            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ display: "none" }} />
            <label className={styles.fieldLabel}>
              Nama
              <input className={styles.field} value={rsvpName} onChange={(e) => setRsvpName(e.target.value)} required placeholder="Nama Anda" />
            </label>
            <fieldset className={styles.attendance}>
              <legend className={styles.fieldLabel}>Konfirmasi Kehadiran</legend>
              {(["Hadir", "Tidak Hadir"] as const).map((option) => (
                <label key={option} className={styles.radioLabel}>
                  <input type="radio" name="attendance" value={option} checked={attendance === option} onChange={() => setAttendance(option)} />
                  {option === "Hadir" ? "Hadir" : "Berhalangan"}
                </label>
              ))}
            </fieldset>
            <label className={styles.fieldLabel}>
              Ucapan &amp; Doa
              <textarea className={styles.field} value={wishMessage} onChange={(e) => setWishMessage(e.target.value)} rows={4} placeholder="Tulis ucapan dan doa terbaik…" />
            </label>
            <button type="submit" className={styles.openBtn} disabled={submitting}>
              {submitting ? "Mengirim…" : "Kirim Konfirmasi & Ucapan"}
            </button>
          </form>
          <div className={styles.wishes}>
            {wishes.map((wish) => (
              <article className={styles.wishCard} key={wish.id} data-reveal>
                <p className={styles.wishName}>{wish.name}</p>
                <p className={styles.copy}>{wish.message}</p>
              </article>
            ))}
          </div>
        </section>

        {/* 10. Penutup */}
        <footer className={styles.closing}>
          <p className={styles.closingLogo}>
            <CoupleLogo logo={data.media.logo} mode={data.media.logoMode} groomName={groom.shortName} brideName={bride.shortName} theme={variant} height={72} color={variant === "kelabu-bokeh" ? "#1a1a1a" : undefined} />
          </p>
          <ThemeOrnament variant={variant} className={styles.ornament} />
          <p className={styles.copy}>
            Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.
          </p>
          <p className={styles.eyebrow}>Kami yang berbahagia</p>
          <h2 className={styles.heroNames}>{groom.shortName} &amp; {bride.shortName}</h2>
          <BrandLogo height={64} tone={variant === "panggung-noir" || variant === "kelabu-bokeh" ? "putih" : "berwarna"} />
        </footer>
      </main>

      {canPlayMusic ? (
        <>
          <audio ref={audioRef} src={data.media.music} loop preload="none" />
          {opened ? (
            <button
              type="button"
              className={`${styles.musicBtn} ${playing ? styles.musicBtnPlaying : ""}`}
              onClick={toggleMusic}
              aria-label={playing ? "Jeda musik" : "Putar musik"}
              aria-pressed={playing}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M9 18V6l10-2v11" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                <circle cx="6.5" cy="18" r="2.8" fill="currentColor" />
                <circle cx="16.5" cy="15" r="2.8" fill="currentColor" />
              </svg>
            </button>
          ) : null}
        </>
      ) : null}
      {lightbox ? (
        <div className={styles.lightbox} role="dialog" aria-modal="true" aria-label="Foto galeri" onClick={() => setLightbox("")}>
          <Image src={lightbox} alt="Foto galeri diperbesar" fill sizes="100vw" style={{ objectFit: "contain" }} />
          <button type="button" className={styles.lightboxClose} aria-label="Tutup">×</button>
        </div>
      ) : null}
      {toast ? <div className={styles.toast} role="status">{toast}</div> : null}
    </div>
  );
}

export function TemplateLengkungKrem(props: TemplateProps) {
  return <SinematikTemplate variant="lengkung-krem" {...props} />;
}
export function TemplateKelabuBokeh(props: TemplateProps) {
  return <SinematikTemplate variant="kelabu-bokeh" {...props} />;
}
export function TemplateAtelierZaitun(props: TemplateProps) {
  return <SinematikTemplate variant="atelier-zaitun" {...props} />;
}
export function TemplateGaleriMonokrom(props: TemplateProps) {
  return <SinematikTemplate variant="galeri-monokrom" {...props} />;
}
export function TemplatePanggungNoir(props: TemplateProps) {
  return <SinematikTemplate variant="panggung-noir" {...props} />;
}
