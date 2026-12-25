"use client";

/**
 * KapelBody — body khusus Kapel Putih versi baru
 * ("Melewati Gerbang Kapel, Menuju Taman Mawar") di bawah KapelScene.
 * Kontrak sama persis dengan KambojaBody/PrianganBody/AnginBody:
 * menerima state + handler hidup dari InvitationEngine (countdown,
 * RSVP/ucapan terpadu, salin rekening, unduh QRIS, lightbox),
 * logika tidak diduplikasi. Kalender mini dari
 * buildMiniCalendar(data.event.date) (tanggal form admin).
 * Aset dipakai ulang: landscape hero/watermark kartu, frame
 * penutup, scroll-backdrop sticky, sudut mawar + mahkota lonceng.
 * Tanpa ketentuan busana dari template.
 */

import Image from "next/image";
import type { FormEvent, RefObject } from "react";
import type { InvitationData, InvitationPayment } from "@/lib/invitation-data";
import type { TemplateSectionTitles } from "@/lib/templates";
import { buildMiniCalendar } from "@/lib/event-date";
import styles from "./kapelBody.module.css";
import BrandLogo from "@/components/BrandLogo";

type Wish = { id: string; name: string; message: string; created_at: string };

function isVideoUrl(url: string): boolean {
  return /\.(mp4|webm|mov)(\?|#|$)/i.test(url);
}


function splitDisplayDate(displayDate: string): { dayNum: string; monthYear: string } | null {
  const m = displayDate.trim().match(/^(\d{1,2})\s+(.+)$/);
  if (!m) return null;
  return { dayNum: m[1], monthYear: m[2].toUpperCase() };
}

function RoseWindowMedallion({ className }: { className?: string }) {
  // Medali jendela mawar orisinal: kaca patri melingkar biru langit/
  // coral/emas/sage di atas lengkung kapel, lonceng emas di bawahnya,
  // daun sage dan mawar kecil di kaki medali.
  const panes = ["#4aa8d8", "#ff7f66", "#e9b949", "#7fb069", "#4aa8d8", "#f6c9d4", "#d9a441", "#7fb069"];
  return (
    <svg className={className} viewBox="0 0 160 160" fill="none" aria-hidden="true">
      <circle cx="80" cy="80" r="74" stroke="#4aa8d8" strokeWidth="1.4" />
      <circle cx="80" cy="80" r="67" stroke="#d9a441" strokeWidth="0.95" strokeDasharray="3 2.5" />
      {/* lengkung kapel */}
      <path d="M40 132 V78 C40 52 58 38 80 30 C102 38 120 52 120 78 V132" stroke="#b9cdd9" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M48 132 V80 C48 58 62 46 80 39 C98 46 112 58 112 80 V132" stroke="#d9a441" strokeWidth="1.2" opacity="0.8" />
      {/* jendela mawar kaca patri */}
      <g transform="translate(80 72)">
        {panes.map((c, i) => (
          <path
            key={i}
            d="M0 0 L0 -26 A26 26 0 0 1 18.4 -18.4 Z"
            fill={c}
            fillOpacity="0.78"
            stroke="#24425e"
            strokeWidth="1.1"
            strokeLinejoin="round"
            transform={`rotate(${i * 45})`}
          />
        ))}
        <circle r="26" fill="none" stroke="#24425e" strokeWidth="1.6" />
        <circle r="10" fill="#fff7e8" stroke="#24425e" strokeWidth="1.3" />
        <circle r="4.6" fill="#ff7f66" stroke="#d94f5c" strokeWidth="1" />
      </g>
      {/* lonceng emas di bawah jendela mawar */}
      <path d="M80 104 V112" stroke="#b97f1e" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M80 110 C86 113 87 120 88.5 126 H71.5 C73 120 74 113 80 110 Z" fill="#d9a441" stroke="#b97f1e" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="80" cy="130" r="2.6" fill="#b97f1e" />
      {/* daun sage + mawar di kaki medali */}
      <path d="M52 142 C62 133 74 132 80 138 C86 132 98 133 108 142 C97 147 87 146 80 142 C73 146 63 147 52 142 Z" fill="#7fb069" fillOpacity="0.55" stroke="#3e7c4f" strokeWidth="1.2" strokeLinejoin="round" />
      <g transform="translate(46 128)">
        {[0, 72, 144, 216, 288].map((deg) => (
          <path key={deg} d="M0 -2 C3.6 -4.2 4 -8.4 1.1 -10.2 C-2.2 -8.2 -2.3 -3.8 0 -2 Z"
            fill="#ffb8a6" stroke="#ff7f66" strokeWidth="1.15" strokeLinejoin="round" transform={`rotate(${deg})`} />
        ))}
        <circle r="2" fill="#d9a441" stroke="#b97f1e" strokeWidth="0.8" />
      </g>
      <g transform="translate(114 128)">
        {[0, 72, 144, 216, 288].map((deg) => (
          <path key={deg} d="M0 -2 C3.6 -4.2 4 -8.4 1.1 -10.2 C-2.2 -8.2 -2.3 -3.8 0 -2 Z"
            fill="#f6c9d4" stroke="#d94f5c" strokeWidth="1.15" strokeLinejoin="round" transform={`rotate(${deg})`} />
        ))}
        <circle r="2" fill="#d9a441" stroke="#b97f1e" strokeWidth="0.8" />
      </g>
    </svg>
  );
}

function CardArt({
  variant = "kapel",
  chapterNum,
}: {
  variant?:
    | "kapel"
    | "kapelCompact"
    | "rose"
    | "bell"
    | "bellWide"
    | "gift"
    | "ledger"
    | "chapter"
    | "clean";
  chapterNum?: string;
}) {
  if (variant === "clean") return null;
  return (
    <span className={styles.cardArt} aria-hidden="true">
      {variant === "bellWide" ? (
        <>
          <RoseWindowMedallion className={styles.cardBellWm} />
          <span className={styles.cardBellBase} />
        </>
      ) : variant === "kapelCompact" ? (
        <>
          <span className={styles.cardWatermarkKapel} />
          <span className={styles.cardBellBaseCompact} />
        </>
      ) : variant === "kapel" ? (
        <>
          <span className={styles.cardWatermarkKapel} />
          <span className={styles.cardBellBase} />
        </>
      ) : variant === "rose" ? (
        <>
          <RoseWindowMedallion className={styles.cardBellWm} />
          <span className={styles.cardBellBaseCompact} />
        </>
      ) : variant === "bell" ? (
        <>
          <RoseWindowMedallion className={styles.cardBellSubtleWm} />
          <span className={styles.cardBellSubtle} />
        </>
      ) : variant === "gift" ? (
        <>
          <RoseWindowMedallion className={styles.cardBellSubtleWm} />
          <span className={styles.cardBellSubtle} />
        </>
      ) : variant === "ledger" ? (
        <span className={styles.cardRoseInBR} />
      ) : variant === "chapter" ? (
        chapterNum ? <span className={styles.cardChapterNum}>{chapterNum}</span> : null
      ) : null}
    </span>
  );
}

function RoseCrest({ className }: { className?: string }) {
  // Mawar coral berlapis di antara garis daun sage + titik emas
  return (
    <svg className={className} viewBox="0 0 64 24" fill="none" aria-hidden="true">
      <path d="M4 12H21M43 12H60" stroke="#7fb069" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M12 8.5V15.5M52 8.5V15.5" stroke="#d9a441" strokeWidth="2" strokeLinecap="round" />
      <g transform="translate(32 12)">
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <path
            key={deg}
            d="M0 -2.2 C3.8 -3.9 4.4 -8.6 1.3 -11 C-2.1 -9 -2.3 -4.8 0 -2.2 Z"
            fill="#ffb8a6"
            stroke="#ff7f66"
            strokeWidth="1.15"
            strokeLinejoin="round"
            transform={`rotate(${deg})`}
          />
        ))}
        {[30, 90, 150, 210, 270, 330].map((deg) => (
          <path
            key={deg}
            d="M0 -1.6 C2.5 -2.7 2.8 -5.8 0.8 -7.3 C-1.5 -6 -1.6 -3.1 0 -1.6 Z"
            fill="#f6c9d4"
            stroke="#d94f5c"
            strokeWidth="1"
            strokeLinejoin="round"
            transform={`rotate(${deg})`}
          />
        ))}
        <circle r="2.3" fill="#d9a441" stroke="#b97f1e" strokeWidth="0.9" />
      </g>
    </svg>
  );
}

function SectionDivider() {
  return (
    <div className={styles.divider} aria-hidden="true">
      <span className={styles.dividerLine} />
      <RoseCrest className={styles.crestMini} />
      <span className={styles.dividerLine} />
    </div>
  );
}

export interface KapelBodyProps {
  data: InvitationData;
  titles: TemplateSectionTitles;
  opened: boolean;
  preview: boolean;
  inert: boolean;
  heroMedia: string;
  openingPhoto: string;
  heroVideoRef: RefObject<HTMLVideoElement | null>;
  parts: { days: string; hours: string; mins: string; secs: string };
  calendarUrl: string;
  quoteText: string;
  quoteRef: string;
  greeting: string;
  intro: string;
  eventTitles: [string, string];
  monogramText: string;
  copyText: (value: string, label: string) => void;
  downloadQris: (url: string) => void;
  setLightbox: (src: string) => void;
  stats: { hadir: number; tidak: number };
  rsvpName: string;
  setRsvpName: (v: string) => void;
  attendance: string;
  setAttendance: (v: "Hadir" | "Tidak Hadir") => void;
  wishMessage: string;
  setWishMessage: (v: string) => void;
  submitRsvpAndWish: (e: FormEvent<HTMLFormElement>) => void;
  wishes: Wish[];
  submitting: "" | "rsvp" | "wish";
}

export function KapelBody({
  data,
  titles,
  preview,
  inert,
  heroMedia,
  openingPhoto,
  heroVideoRef,
  parts,
  calendarUrl,
  quoteText,
  quoteRef,
  greeting,
  intro,
  eventTitles,
  monogramText,
  copyText,
  downloadQris,
  setLightbox,
  stats,
  rsvpName,
  setRsvpName,
  attendance,
  setAttendance,
  wishMessage,
  setWishMessage,
  submitRsvpAndWish,
  wishes,
  submitting,
}: KapelBodyProps) {
  const { bride, groom } = data.couple;
  const [monoFirst = "", monoSecond = ""] = monogramText
    .split("&")
    .map((s) => s.trim());
  const sealInitials = `${monoFirst.charAt(0) || "R"}${monoSecond.charAt(0) || "G"}`;
  // Kalender mini mengikuti Tanggal Acara dari form admin (data.event.date).
  const miniCalendar = buildMiniCalendar(data.event.date);

  const renderPerson = (
    person: typeof bride,
    role: string,
    cardVariant: "rose" | "kapelCompact"
  ) => (
    <article className={`${styles.panel} ${styles.personCard}`} data-reveal>
      <CardArt variant={cardVariant} />
      <RoseCrest className={styles.cardCrest} />
      {person.photo ? (
        <div className={styles.personPhoto}>
          <Image
            src={person.photo}
            alt={`Foto ${person.fullName || person.shortName}`}
            fill
            sizes="(max-width: 430px) 100vw, 430px"
            style={{ objectFit: "cover" }}
          />
        </div>
      ) : (
        <div className={styles.monogramDisc} aria-hidden="true">
          {(person.shortName.trim().charAt(0) || "N").toUpperCase()}
        </div>
      )}
      <span className={styles.rolePill}>{role}</span>
      <h3 className={styles.personName}>{person.fullName || person.shortName}</h3>
      <p className={styles.parentsCopy}>
        {person.label || (role === "Mempelai Wanita" ? "Putri dari" : "Putra dari")}
        <br />
        <strong>
          {person.parents.father}
          {person.parents.father && person.parents.mother ? " & " : ""}
          {person.parents.mother}
        </strong>
      </p>
      {person.instagram.url ? (
        <a
          className={styles.igPill}
          href={person.instagram.url}
          target="_blank"
          rel="noreferrer"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="5" />
            <circle cx="12" cy="12" r="4" />
            <circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none" />
          </svg>
          @{person.instagram.username || "instagram"}
        </a>
      ) : null}
      <RoseCrest className={styles.cardCrestBottom} />
    </article>
  );

  const eventDateSplit = splitDisplayDate(data.event.displayDate);

  const renderEvent = (title: string, time: string, cardVariant: "bellWide" | "kapel") => (
    <article className={`${styles.panel} ${styles.eventCard}`} data-reveal>
      <CardArt variant={cardVariant} />
      <RoseCrest className={styles.cardCrest} />
      <p className={styles.eventTitle}>{title}</p>
      <p className={styles.eventWeekday}>{data.event.day}</p>
      {eventDateSplit ? (
        <>
          <p className={styles.eventDayBig}>{eventDateSplit.dayNum}</p>
          <p className={styles.eventMonthYear}>{eventDateSplit.monthYear}</p>
        </>
      ) : (
        <p className={styles.eventDate}>{data.event.displayDate}</p>
      )}
      {time ? <p className={styles.eventTime}>Pukul : {time}</p> : null}
      <div className={styles.eventIconRule} aria-hidden="true">
        <span className={styles.eventRuleLine} />
        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 1.6 15.2 6.2h-1.4v3h3.6V21h-4.6v-4.8a1.9 1.9 0 0 0-3.8 0V21H4.6V9.2h3.6v-3H6.8L12 1.6Z" />
        </svg>
        <span className={styles.eventRuleLine} />
      </div>
      {data.event.locationName ? (
        <p className={styles.eventPlace}>
          <span className={styles.eventPlaceLabel}>Tempat : </span>
          {data.event.locationName}
        </p>
      ) : null}
      {data.event.locationCity ? <p className={styles.eventCity}>{data.event.locationCity}</p> : null}
      {data.event.mapsUrl ? (
        <a
          className={styles.mapBtn}
          href={data.event.mapsUrl}
          target="_blank"
          rel="noreferrer"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z" />
          </svg>
          Lihat Lokasi
        </a>
      ) : null}
      <RoseCrest className={styles.cardCrestBottom} />
    </article>
  );

  const renderPayment = (pay: InvitationPayment, index: number) => {
    const qrisImage = pay.images?.qrisImage || "";
    return (
      <article className={`${styles.panel} ${styles.giftCard}`} key={pay.id || index} data-reveal>
        <CardArt variant="gift" />
        <span className={styles.waxSeal} aria-hidden="true">
          {sealInitials}
        </span>
        {pay.images?.logo ? (
          <Image
            src={pay.images.logo}
            alt={`Logo ${pay.bank}`}
            width={0}
            height={0}
            sizes="120px"
            style={{ height: 34, width: "auto", objectFit: "contain" }}
          />
        ) : null}
        <h3 className={styles.giftTitle}>{pay.bank || "Amplop Digital"}</h3>
        {pay.holderName ? <p className={styles.copy}>a.n. {pay.holderName}</p> : null}
        {pay.isQris && qrisImage ? (
          <>
            <div className={styles.qrisWrap}>
              <Image
                src={qrisImage}
                alt="Kode QRIS amplop digital"
                fill
                sizes="240px"
                style={{ objectFit: "contain" }}
              />
            </div>
            <button
              type="button"
              className={styles.outlineBtn}
              onClick={() => downloadQris(qrisImage)}
            >
              Unduh QRIS
            </button>
          </>
        ) : pay.isAddress || pay.address ? (
          <>
            <p className={styles.giftValue}>{pay.address}</p>
            {pay.address ? (
              <button
                type="button"
                className={styles.outlineBtn}
                onClick={() => copyText(pay.address || "", "Alamat")}
              >
                Salin Alamat
              </button>
            ) : null}
          </>
        ) : (
          <>
            {pay.accountNumber ? <p className={styles.giftValue}>{pay.accountNumber}</p> : null}
            {pay.accountNumber ? (
              <button
                type="button"
                className={styles.outlineBtn}
                onClick={() => copyText(pay.accountNumber || "", "Nomor rekening")}
              >
                Salin Rekening
              </button>
            ) : null}
          </>
        )}
      </article>
    );
  };

  return (
    <main className={styles.body} inert={inert}>
      {/* Backdrop sticky 9:16 gading mengikuti scroll */}
      <div className={styles.stickyBackdrop} aria-hidden="true" />

      {/* 1. Hero & hitung mundur (landscape taman kapel + menara lonceng) */}
      <header className={styles.hero}>
        <div className={styles.heroBg} aria-hidden="true" />
        <p className={styles.heroMiniMono} aria-hidden="true">
          {monoFirst}
          {monoSecond ? (
            <>
              <span>&amp;</span>
              {monoSecond}
            </>
          ) : null}
        </p>
        <p className={styles.eyebrow}>Hitung Mundur</p>
        {isVideoUrl(heroMedia) ? (
          <div className={styles.heroVideoWrap}>
            <video
              ref={heroVideoRef}
              src={heroMedia}
              poster={openingPhoto || undefined}
              muted
              loop
              playsInline
              preload={preview ? "none" : "metadata"}
              className={styles.heroVideo}
              aria-label={`Video ${bride.shortName} dan ${groom.shortName}`}
            />
          </div>
        ) : null}
        <div className={styles.countdown} role="timer" aria-label="Hitung mundur acara">
          {(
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
          ))}
        </div>
        <a
          className={styles.outlineBtn}
          href={calendarUrl}
          target="_blank"
          rel="noreferrer"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
          Save the Date
        </a>
      </header>

      {/* 2. Kutipan / ayat — medali jendela mawar */}
      <section className={styles.section} data-reveal>
        <div className={styles.quoteCard}>
          <RoseWindowMedallion className={styles.quoteRoseWm} />
          <span className={styles.quoteMark} aria-hidden="true">“</span>
          <p className={styles.quoteText}>{quoteText}</p>
          <span className={styles.quoteBadge}>{quoteRef}</span>
        </div>
      </section>

      {/* 3. Profil mempelai — band slate gelap + mawar sudut */}
      <section className={`${styles.section} ${styles.sectionSlateDark}`}>
        <span className={styles.elemRoseTRDark} aria-hidden="true" />
        <span className={styles.elemRoseBLDark} aria-hidden="true" />
        <SectionDivider />
        <p className={styles.eyebrow}>{titles.couple[0]}</p>
        <h2 className={styles.title}>{titles.couple[1]}</h2>
        <p className={styles.greeting}>{greeting}</p>
        <p className={styles.copy}>{intro}</p>
        <div className={styles.personGrid}>
          {renderPerson(bride, "Mempelai Wanita", "rose")}
          <div className={styles.ampMedallion} aria-hidden="true">&amp;</div>
          {renderPerson(groom, "Mempelai Pria", "kapelCompact")}
        </div>
      </section>

      {/* 4. Kisah kondisional — nomor bab */}
      {data.media.story.length > 0 ? (
        <section className={styles.section}>
          <SectionDivider />
          <p className={styles.eyebrow}>{titles.story[0]}</p>
          <h2 className={styles.title}>{titles.story[1]}</h2>
          <div className={styles.timeline}>
            {data.media.story.map((item, i) => (
              <div className={styles.storyItem} key={i} data-reveal>
                <span className={styles.storyNode} aria-hidden="true" />
                <article className={`${styles.panel} ${styles.storyCard}`}>
                  <CardArt variant="chapter" chapterNum={String(i + 1).padStart(2, "0")} />
                  {item.src ? (
                    <div className={styles.storyPhoto}>
                      <Image
                        src={item.src}
                        alt={item.title || "Kisah kami"}
                        fill
                        sizes="(max-width: 430px) 100vw, 430px"
                        style={{ objectFit: "cover" }}
                      />
                    </div>
                  ) : null}
                  {item.year ? <span className={styles.yearBadge}>{item.year}</span> : null}
                  {item.title ? <h3 className={styles.storyTitle}>{item.title}</h3> : null}
                  {item.subtitle ? <p className={styles.storyCopy}>{item.subtitle}</p> : null}
                </article>
              </div>
            ))}
          </div>
        </section>
      ) : null}


      {/* 4b. Kalender mini — dari tanggal form admin */}
      {miniCalendar ? (
        <section className={styles.section}>
          <span className={styles.elemRoseSmallTR} aria-hidden="true" />
          <SectionDivider />
          <p className={styles.eyebrow}>{titles.calendar[0]}</p>
          <h2 className={styles.title}>{titles.calendar[1]}</h2>
          <div
            className={`${styles.panel} ${styles.calendarCard}`}
            data-reveal
            role="img"
            aria-label={`Kalender ${miniCalendar.monthName} ${miniCalendar.year}, hari acara tanggal ${miniCalendar.day}`}
          >
            <p className={styles.calendarMonth}>
              {miniCalendar.monthName} <span>{miniCalendar.year}</span>
            </p>
            <div className={styles.calendarGrid} aria-hidden="true">
              {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => (
                <span key={d} className={styles.calendarHead}>{d}</span>
              ))}
              {miniCalendar.cells.map((day, i) =>
                day === null ? (
                  <span key={`blank-${i}`} />
                ) : (
                  <span
                    key={day}
                    className={`${styles.calendarDay} ${day === miniCalendar.day ? styles.calendarDayMark : ""}`}
                  >
                    {day}
                  </span>
                )
              )}
            </div>
            <p className={styles.copy}>
              {miniCalendar.weekdayName} · {miniCalendar.displayDate}
            </p>
          </div>
        </section>
      ) : null}

      {/* 5. Acara — band slate gelap + mawar kiri-atas (cermin) */}
      <section className={`${styles.section} ${styles.sectionSlateDark}`}>
        <span className={styles.elemRoseTL} aria-hidden="true" />
        <SectionDivider />
        <p className={styles.eyebrow}>{titles.events[0]}</p>
        <h2 className={styles.title}>{titles.events[1]}</h2>
        <div className={styles.eventGrid}>
          {renderEvent(eventTitles[0], data.event.akad.time, "bellWide")}
          {renderEvent(eventTitles[1], data.event.resepsi.time, "kapel")}
        </div>
      </section>

      {/* 6. Live streaming kondisional — pedimen mahkota lonceng */}
      {data.event.livestream.url ? (
        <section className={styles.section}>
          <SectionDivider />
          <p className={styles.eyebrow}>Saksikan Bersama</p>
          <h2 className={styles.title}>Siaran Langsung</h2>
          <span className={styles.elemBellTopBar} aria-hidden="true" />
          <div className={styles.liveCard} data-reveal>
            <CardArt variant="bell" />
            <span className={styles.liveBadge}>
              <span className={styles.liveDot} aria-hidden="true" />
              Siaran Langsung
            </span>
            {data.event.livestream.time ? (
              <p className={styles.copy}>{data.event.livestream.time}</p>
            ) : null}
            <a
              className={styles.primaryBtn}
              href={data.event.livestream.url}
              target="_blank"
              rel="noreferrer"
            >
              Tonton di Sini
            </a>
          </div>
        </section>
      ) : null}

      {/* 7. Galeri + lightbox — mawar kiri-bawah (rotasi) */}
      {data.media.gallery.length > 0 || data.media.galleryVideo ? (
        <section className={styles.section}>
          <span className={styles.elemRoseBL} aria-hidden="true" />
          <SectionDivider />
          <p className={styles.eyebrow}>{titles.gallery[0]}</p>
          <h2 className={styles.title}>{titles.gallery[1]}</h2>
          {data.media.galleryVideo ? (
            <video
              src={data.media.galleryVideo}
              controls
              playsInline
              preload={preview ? "none" : "metadata"}
              poster={data.media.gallery[0]?.src || openingPhoto || undefined}
              className={styles.galleryVideo}
            />
          ) : null}
          <div className={styles.galleryGrid}>
            {data.media.gallery.map((item, i) => (
              <button
                type="button"
                key={`${item.src}-${i}`}
                className={`${styles.galleryItem} ${item.isLandscape ? styles.galleryWide : ""}`}
                onClick={() => setLightbox(item.src)}
                aria-label={`Perbesar foto galeri ${i + 1}`}
              >
                <Image
                  src={item.src}
                  alt=""
                  fill
                  sizes="(max-width: 430px) 50vw, 215px"
                  style={{ objectFit: "cover" }}
                />
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* 8. Amplop digital — mawar kanan-atas, mahkota lonceng dasar kartu */}
      {data.payment.length > 0 ? (
        <section className={styles.section}>
          <span className={styles.elemRoseSmallTR} aria-hidden="true" />
          <SectionDivider />
          <p className={styles.eyebrow}>{titles.gift[0]}</p>
          <h2 className={styles.title}>{titles.gift[1]}</h2>
          <p className={styles.copy}>
            Doa restu Anda adalah hadiah terindah. Bila berkenan memberi tanda kasih, tersedia
            pilihan berikut.
          </p>
          <div className={styles.giftGrid}>{data.payment.map(renderPayment)}</div>
        </section>
      ) : null}

      {/* 9. RSVP + ucapan terpadu + daftar ucapan */}
      <section className={styles.section}>
        <SectionDivider />
        <p className={styles.eyebrow}>{`${titles.rsvp[0]} · ${titles.wishes[0]}`}</p>
        <h2 className={styles.title}>{titles.rsvp[1]}</h2>
        <p className={styles.copy}>
          Konfirmasi kehadiran sekaligus titipkan doa terbaik untuk kedua mempelai.
        </p>
        <div className={styles.statRow}>
          <span className={styles.statPill}>
            <strong>{stats.hadir}</strong> Hadir
          </span>
          <span className={styles.statPill}>
            <strong>{stats.tidak}</strong> Berhalangan
          </span>
        </div>
        <form className={`${styles.panel} ${styles.formPanel}`} onSubmit={submitRsvpAndWish}>
          <CardArt variant="ledger" />
          <label className={styles.fieldLabel}>
            Nama Lengkap
            <input
              className={styles.input}
              value={rsvpName}
              onChange={(e) => setRsvpName(e.target.value)}
              placeholder="Nama Anda"
              autoComplete="name"
            />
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
          <label className={styles.fieldLabel}>
            Ucapan &amp; Doa
            <textarea
              className={styles.textarea}
              value={wishMessage}
              onChange={(e) => setWishMessage(e.target.value)}
              placeholder="Tulis doa terbaik untuk kedua mempelai (opsional)…"
              rows={4}
              maxLength={500}
            />
          </label>
          <input
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className={styles.honeypot}
          />
          <button
            type="submit"
            className={styles.primaryBtn}
            disabled={Boolean(submitting)}
          >
            {submitting ? "Mengirim…" : "Kirim Konfirmasi & Doa"}
          </button>
        </form>
        <div className={styles.wishList}>
          {wishes.map((wish) => (
            <article className={styles.wishCard} key={wish.id}>
              <div className={styles.wishAvatar} aria-hidden="true">
                {(wish.name.trim().charAt(0) || "T").toUpperCase()}
              </div>
              <div className={styles.wishContent}>
                <strong>{wish.name}</strong>
                <p>{wish.message}</p>
              </div>
            </article>
          ))}
          {wishes.length === 0 ? (
            <p className={styles.copy}>Belum ada ucapan. Jadilah yang pertama memberi doa.</p>
          ) : null}
        </div>
      </section>

      {/* 10. Penutup — frame-v2 */}
      <footer className={styles.closing}>
        <div className={styles.closingBg} aria-hidden="true" />
        <SectionDivider />
        <p className={styles.copy}>
          Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i
          berkenan hadir dan memberikan doa restu.
        </p>
        <p className={styles.eyebrow}>Kami yang berbahagia</p>
        <p className={styles.closingNames}>
          {bride.shortName} <span>&amp;</span> {groom.shortName}
        </p>
        <div className={styles.finePrint} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
          <span>Undangan digital oleh</span>
          <span style={{ background: "rgba(255,255,255,0.85)", borderRadius: 16, padding: "8px 14px", display: "inline-flex" }}>
            <BrandLogo tone="berwarna" height={64} />
          </span>
        </div>
      </footer>
    </main>
  );
}
