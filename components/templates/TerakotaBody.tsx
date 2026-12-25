"use client";

/**
 * TerakotaBody — body khusus Terakota Rustic versi baru
 * ("Melewati Gerbang Lengkung, Menuju Halaman Rustic") di bawah TerakotaScene.
 * Kontrak sama persis dengan PrianganBody/AnginBody/SoganBody:
 * menerima state + handler hidup dari InvitationEngine (countdown,
 * RSVP/ucapan terpadu, salin rekening, unduh QRIS, lightbox),
 * logika tidak diduplikasi. Kalender mini dari
 * buildMiniCalendar(data.event.date) (tanggal form admin).
 * Aset dipakai ulang: landscape hero/watermark kartu, frame
 * penutup, scroll-backdrop sticky, sudut bunga matahari + mahkota matahari.
 */

import Image from "next/image";
import type { FormEvent, RefObject } from "react";
import type { InvitationData, InvitationPayment } from "@/lib/invitation-data";
import type { TemplateSectionTitles } from "@/lib/templates";
import { buildMiniCalendar } from "@/lib/event-date";
import styles from "./terakotaBody.module.css";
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

function SunMedallion({ className }: { className?: string }) {
  // Medali matahari orisinal: matahari terakota bersinar di atas
  // lengkung gerbang, ranting zaitun dua sisi, vas gerabah +
  // bunga matahari di pangkalnya.
  const rays = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
  return (
    <svg className={className} viewBox="0 0 160 160" fill="none" aria-hidden="true">
      <circle cx="80" cy="80" r="74" stroke="#0e9594" strokeWidth="1.4" />
      <circle cx="80" cy="80" r="67" stroke="#c99700" strokeWidth="0.95" strokeDasharray="3 2.5" />
      {/* lengkung gerbang terakota */}
      <path d="M34 134 V84 C34 52 54 34 80 34 C106 34 126 52 126 84 V134" stroke="#e4572e" strokeWidth="4" strokeLinecap="round" />
      <path d="M44 134 V86 C44 60 60 44 80 44 C100 44 116 60 116 86 V134" stroke="#f2b705" strokeWidth="1.6" strokeLinecap="round" opacity="0.85" />
      {/* matahari bersinar */}
      <g transform="translate(80 74)">
        {rays.map((deg) => (
          <path key={deg} d="M0 -30 L4.5 -19 L-4.5 -19 Z" fill="#ff7a5c" stroke="#c94f2e" strokeWidth="0.9" strokeLinejoin="round" transform={`rotate(${deg})`} />
        ))}
        <circle r="17" fill="#f2b705" stroke="#b97a00" strokeWidth="1.6" />
        <circle r="11.5" fill="none" stroke="#e4572e" strokeWidth="1.4" />
        <circle r="3.4" fill="#e4572e" />
      </g>
      {/* ranting zaitun dua sisi */}
      {[1, -1].map((dir) => (
        <g key={dir} transform={`translate(80 0) scale(${dir} 1)`}>
          <path d="M34 128 C44 116 46 104 42 92" stroke="#386641" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="40" cy="104" rx="7" ry="3.4" fill="#6a994e" transform="rotate(-38 40 104)" />
          <ellipse cx="46" cy="114" rx="7" ry="3.4" fill="#6a994e" fillOpacity="0.75" transform="rotate(24 46 114)" />
          <circle cx="38" cy="96" r="3.6" fill="#386641" />
        </g>
      ))}
      {/* vas gerabah + bunga matahari di pangkal */}
      <g transform="translate(80 122)">
        <path d="M-13 -6 H13 C15 2 19 5 19 12 C19 21 11 26 0 26 C-11 26 -19 21 -19 12 C-19 5 -15 2 -13 -6 Z" fill="#e4572e" stroke="#c94f2e" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M-15 4 C-6 8 6 8 15 4 M-17 13 C-7 17 7 17 17 13" stroke="#fdf3d8" strokeWidth="1.8" opacity="0.85" />
        <path d="M-14 -6 H14" stroke="#0e9594" strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function CardArt({
  variant = "courtyard",
  chapterNum,
}: {
  variant?:
    | "courtyard"
    | "courtyardCompact"
    | "sunflower"
    | "sun"
    | "sunWide"
    | "gift"
    | "ledger"
    | "chapter"
    | "clean";
  chapterNum?: string;
}) {
  if (variant === "clean") return null;
  return (
    <span className={styles.cardArt} aria-hidden="true">
      {variant === "sunWide" ? (
        <>
          <SunMedallion className={styles.cardSunWm} />
          <span className={styles.cardSunBase} />
        </>
      ) : variant === "courtyardCompact" ? (
        <>
          <span className={styles.cardWatermarkCourtyard} />
          <span className={styles.cardSunBaseCompact} />
        </>
      ) : variant === "courtyard" ? (
        <>
          <span className={styles.cardWatermarkCourtyard} />
          <span className={styles.cardSunBase} />
        </>
      ) : variant === "sunflower" ? (
        <>
          <SunMedallion className={styles.cardSunWm} />
          <span className={styles.cardSunBaseCompact} />
        </>
      ) : variant === "sun" ? (
        <>
          <SunMedallion className={styles.cardSunSubtleWm} />
          <span className={styles.cardSunSubtle} />
        </>
      ) : variant === "gift" ? (
        <>
          <SunMedallion className={styles.cardSunSubtleWm} />
          <span className={styles.cardSunSubtle} />
        </>
      ) : variant === "ledger" ? (
        <span className={styles.cardSunflowerInBR} />
      ) : variant === "chapter" ? (
        chapterNum ? <span className={styles.cardChapterNum}>{chapterNum}</span> : null
      ) : null}
    </span>
  );
}

function SunflowerCrest({ className }: { className?: string }) {
  // Bunga matahari delapan kelopak di antara garis zaitun + titik turquoise
  return (
    <svg className={className} viewBox="0 0 64 24" fill="none" aria-hidden="true">
      <path d="M4 12H21M43 12H60" stroke="#6a994e" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M12 8.5V15.5M52 8.5V15.5" stroke="#0e9594" strokeWidth="2" strokeLinecap="round" />
      <g transform="translate(32 12)">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <path
            key={deg}
            d="M0 -2.6 C3 -5 3.2 -9.4 0 -11.4 C-3.2 -9.4 -3 -5 0 -2.6 Z"
            fill="#ffd34d"
            stroke="#e8a400"
            strokeWidth="1.1"
            strokeLinejoin="round"
            transform={`rotate(${deg})`}
          />
        ))}
        <circle r="3" fill="#5a2d12" stroke="#b97a00" strokeWidth="0.9" />
      </g>
    </svg>
  );
}

function SectionDivider() {
  return (
    <div className={styles.divider} aria-hidden="true">
      <span className={styles.dividerLine} />
      <SunflowerCrest className={styles.crestMini} />
      <span className={styles.dividerLine} />
    </div>
  );
}

export interface TerakotaBodyProps {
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

export function TerakotaBody({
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
}: TerakotaBodyProps) {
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
    cardVariant: "sunflower" | "courtyardCompact"
  ) => (
    <article className={`${styles.panel} ${styles.personCard}`} data-reveal>
      <CardArt variant={cardVariant} />
      <SunflowerCrest className={styles.cardCrest} />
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
      <SunflowerCrest className={styles.cardCrestBottom} />
    </article>
  );

  const eventDateSplit = splitDisplayDate(data.event.displayDate);

  const renderEvent = (title: string, time: string, cardVariant: "sunWide" | "courtyard") => (
    <article className={`${styles.panel} ${styles.eventCard}`} data-reveal>
      <CardArt variant={cardVariant} />
      <SunflowerCrest className={styles.cardCrest} />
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
          <path d="M12 3 2.5 10.6h2.8V20h5.1v-5.6h3.2V20h5.1v-9.4h2.8L12 3Z" />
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
          className={styles.oliveBtn}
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
      <SunflowerCrest className={styles.cardCrestBottom} />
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

      {/* 1. Hero & hitung mundur (landscape halaman rustic + pohon zaitun) */}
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

      {/* 2. Kutipan / ayat — medali matahari */}
      <section className={styles.section} data-reveal>
        <div className={styles.quoteCard}>
          <SunMedallion className={styles.quoteSunWm} />
          <span className={styles.quoteMark} aria-hidden="true">“</span>
          <p className={styles.quoteText}>{quoteText}</p>
          <span className={styles.quoteBadge}>{quoteRef}</span>
        </div>
      </section>

      {/* 3. Profil mempelai — band hijau zaitun gelap + bunga matahari sudut */}
      <section className={`${styles.section} ${styles.sectionOliveDark}`}>
        <span className={styles.elemSunflowerTRDark} aria-hidden="true" />
        <span className={styles.elemSunflowerBLDark} aria-hidden="true" />
        <SectionDivider />
        <p className={styles.eyebrow}>{titles.couple[0]}</p>
        <h2 className={styles.title}>{titles.couple[1]}</h2>
        <p className={styles.greeting}>{greeting}</p>
        <p className={styles.copy}>{intro}</p>
        <div className={styles.personGrid}>
          {renderPerson(bride, "Mempelai Wanita", "sunflower")}
          <div className={styles.ampMedallion} aria-hidden="true">&amp;</div>
          {renderPerson(groom, "Mempelai Pria", "courtyardCompact")}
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
          <span className={styles.elemSunflowerSmallTR} aria-hidden="true" />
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

      {/* 5. Acara — band hijau zaitun gelap + bunga matahari kiri-atas (cermin) */}
      <section className={`${styles.section} ${styles.sectionOliveDark}`}>
        <span className={styles.elemSunflowerTL} aria-hidden="true" />
        <SectionDivider />
        <p className={styles.eyebrow}>{titles.events[0]}</p>
        <h2 className={styles.title}>{titles.events[1]}</h2>
        <div className={styles.eventGrid}>
          {renderEvent(eventTitles[0], data.event.akad.time, "sunWide")}
          {renderEvent(eventTitles[1], data.event.resepsi.time, "courtyard")}
        </div>
      </section>

      {/* 6. Live streaming kondisional — pedimen mahkota matahari */}
      {data.event.livestream.url ? (
        <section className={styles.section}>
          <SectionDivider />
          <p className={styles.eyebrow}>Saksikan Bersama</p>
          <h2 className={styles.title}>Siaran Langsung</h2>
          <span className={styles.elemSunTopBar} aria-hidden="true" />
          <div className={styles.liveCard} data-reveal>
            <CardArt variant="sun" />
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

      {/* 7. Galeri + lightbox — bunga matahari kiri-bawah (rotasi) */}
      {data.media.gallery.length > 0 || data.media.galleryVideo ? (
        <section className={styles.section}>
          <span className={styles.elemSunflowerBL} aria-hidden="true" />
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

      {/* 8. Amplop digital — bunga matahari kanan-atas, mahkota matahari dasar kartu */}
      {data.payment.length > 0 ? (
        <section className={styles.section}>
          <span className={styles.elemSunflowerSmallTR} aria-hidden="true" />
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
