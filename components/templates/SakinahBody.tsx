"use client";

/**
 * SakinahBody — body khusus Monogram Sakinah versi baru
 * ("Dua Rantai, Satu Medali Pusaka") di bawah SakinahScene. Kontrak
 * sama persis dengan PrianganBody/AnginBody/SoganBody: menerima
 * state + handler hidup dari InvitationEngine (countdown, RSVP/ucapan
 * terpadu, salin rekening, unduh QRIS, lightbox), logika tidak
 * diduplikasi. Kalender mini dari buildMiniCalendar(data.event.date)
 * (tanggal form admin). Syar'i tanpa foto wajah: foto mempelai, foto
 * kisah, galeri, video hero, dan logo pembayaran TIDAK dirender
 * (capabilities monogram-sakinah: gallery/couplePhotos/heroVideo/
 * galleryVideo/paymentLogos false) — profil memakai
 * ilustrasi syari tanpa wajah (keputusan user 2026-12-25).
 */

import Image from "next/image";
import CoupleLogo from "@/components/CoupleLogo";
import type { FormEvent } from "react";
import type { InvitationData, InvitationPayment } from "@/lib/invitation-data";
import type { TemplateSectionTitles } from "@/lib/templates";
import { buildMiniCalendar } from "@/lib/event-date";
import styles from "./sakinahBody.module.css";
import BrandLogo from "@/components/BrandLogo";

type Wish = { id: string; name: string; message: string; created_at: string };

function splitDisplayDate(displayDate: string): { dayNum: string; monthYear: string } | null {
  const m = displayDate.trim().match(/^(\d{1,2})\s+(.+)$/);
  if (!m) return null;
  return { dayNum: m[1], monthYear: m[2].toUpperCase() };
}

function MedallionMark({ className }: { className?: string }) {
  // Medali pusaka dua rantai orisinal: cakram krem kosong berbingkai
  // emas + cincin girih emerald, dua rantai mata oval dari roset
  // keluarga kiri-kanan menyambung ke bail medali, untaian melati +
  // aksen coral/biru langit pucat di kaki medali.
  const links = [0, 1, 2, 3, 4, 5];
  return (
    <svg className={className} viewBox="0 0 160 160" fill="none" aria-hidden="true">
      <circle cx="80" cy="80" r="74" stroke="#147a4d" strokeWidth="1.4" />
      <circle cx="80" cy="80" r="67" stroke="#b98f4a" strokeWidth="0.95" strokeDasharray="3 2.5" />
      {/* roset keluarga */}
      {[26, 134].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="52" r="11" fill="#147a4d" stroke="#c9a45c" strokeWidth="1.8" />
          <path d={`M${cx} 44 L${cx + 3} 49 L${cx + 8} 52 L${cx + 3} 55 L${cx} 60 L${cx - 3} 55 L${cx - 8} 52 L${cx - 3} 49 Z`} fill="#e6c87e" />
          <circle cx={cx} cy="52" r="2.2" fill="#f08a6b" />
        </g>
      ))}
      {/* dua rantai mata oval ke bail medali */}
      {links.map((i) => {
        const u = i / (links.length - 1);
        const lx = 34 + u * 22, ly = 58 + Math.sin(u * Math.PI * 0.72) * 16;
        const rx = 126 - u * 22, ry = ly;
        return (
          <g key={i} stroke="#b98f4a" strokeWidth="1.7" fill="none">
            <ellipse cx={lx} cy={ly} rx={i % 2 ? 3.2 : 4.4} ry={i % 2 ? 4.4 : 3.2} transform={`rotate(${28 - u * 20} ${lx} ${ly})`} />
            <ellipse cx={rx} cy={ry} rx={i % 2 ? 3.2 : 4.4} ry={i % 2 ? 4.4 : 3.2} transform={`rotate(${-28 + u * 20} ${rx} ${ry})`} />
          </g>
        );
      })}
      {/* medali pusaka kosong */}
      <circle cx="80" cy="88" r="34" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="3" />
      <circle cx="80" cy="88" r="27" fill="none" stroke="#147a4d" strokeWidth="5" strokeDasharray="4.5 3.2" opacity="0.85" />
      <circle cx="80" cy="88" r="21" fill="none" stroke="#b98f4a" strokeWidth="1.2" />
      <path d="M80 74 L84 84 L94 88 L84 92 L80 102 L76 92 L66 88 L76 84 Z" fill="#2fae72" opacity="0.55" />
      <circle cx="80" cy="88" r="3" fill="#f08a6b" />
      {/* bail kiri-kanan tempat rantai menyambung */}
      <circle cx="47" cy="76" r="4" fill="none" stroke="#b98f4a" strokeWidth="2" />
      <circle cx="113" cy="76" r="4" fill="none" stroke="#b98f4a" strokeWidth="2" />
      {/* untaian melati di kaki medali */}
      {[58, 69, 80, 91, 102].map((cx, i) => (
        <g key={cx}>
          <circle cx={cx} cy={130 + (i % 2) * 4} r="4.6" fill="#fff6e0" stroke="#b98f4a" strokeWidth="1" />
          <circle cx={cx} cy={130 + (i % 2) * 4} r="1.5" fill={i % 2 ? "#7fc4e8" : "#f08a6b"} />
        </g>
      ))}
      <path d="M50 138 C62 130 72 130 80 136 C88 130 98 130 110 138 C100 144 90 142 80 138 C70 142 60 144 50 138 Z" fill="#2fae72" fillOpacity="0.5" stroke="#147a4d" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

function CardArt({
  variant = "akad",
  chapterNum,
}: {
  variant?:
    | "akad"
    | "akadCompact"
    | "jasmine"
    | "medallion"
    | "medallionWide"
    | "gift"
    | "ledger"
    | "chapter"
    | "clean";
  chapterNum?: string;
}) {
  if (variant === "clean") return null;
  return (
    <span className={styles.cardArt} aria-hidden="true">
      {variant === "medallionWide" ? (
        <>
          <MedallionMark className={styles.cardMedallionWm} />
          <span className={styles.cardMedallionBase} />
        </>
      ) : variant === "akadCompact" ? (
        <>
          <span className={styles.cardWatermarkAkad} />
          <span className={styles.cardMedallionBaseCompact} />
        </>
      ) : variant === "akad" ? (
        <>
          <span className={styles.cardWatermarkAkad} />
          <span className={styles.cardMedallionBase} />
        </>
      ) : variant === "jasmine" ? (
        <>
          <MedallionMark className={styles.cardMedallionWm} />
          <span className={styles.cardMedallionBaseCompact} />
        </>
      ) : variant === "medallion" ? (
        <>
          <MedallionMark className={styles.cardMedallionSubtleWm} />
          <span className={styles.cardMedallionSubtle} />
        </>
      ) : variant === "gift" ? (
        <>
          <MedallionMark className={styles.cardMedallionSubtleWm} />
          <span className={styles.cardMedallionSubtle} />
        </>
      ) : variant === "ledger" ? (
        <span className={styles.cardJasmineInBR} />
      ) : variant === "chapter" ? (
        chapterNum ? <span className={styles.cardChapterNum}>{chapterNum}</span> : null
      ) : null}
    </span>
  );
}

function GirihCrest({ className }: { className?: string }) {
  // Crest girih-melati: bintang delapan emerald berbingkai emas,
  // mata rantai kecil + kuntum melati kiri-kanan, titik coral.
  return (
    <svg className={className} viewBox="0 0 64 24" fill="none" aria-hidden="true">
      <path d="M3 12H20M44 12H61" stroke="#2fae72" strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="11" cy="12" rx="3.4" ry="2.4" stroke="#b98f4a" strokeWidth="1.6" />
      <ellipse cx="53" cy="12" rx="3.4" ry="2.4" stroke="#b98f4a" strokeWidth="1.6" />
      <circle cx="18" cy="12" r="2.4" fill="#fff6e0" stroke="#b98f4a" strokeWidth="1.1" />
      <circle cx="46" cy="12" r="2.4" fill="#fff6e0" stroke="#b98f4a" strokeWidth="1.1" />
      <path d="M32 2L35.2 7.2L40.5 4.8L37.8 10L43 12L37.8 14L40.5 19.2L35.2 16.8L32 22L28.8 16.8L23.5 19.2L26.2 14L21 12L26.2 10L23.5 4.8L28.8 7.2Z" fill="#147a4d" stroke="#c9a45c" strokeWidth="1.3" strokeLinejoin="round" />
      <circle cx="32" cy="12" r="2.6" fill="#f08a6b" />
    </svg>
  );
}

function SectionDivider() {
  return (
    <div className={styles.divider} aria-hidden="true">
      <span className={styles.dividerLine} />
      <GirihCrest className={styles.crestMini} />
      <span className={styles.dividerLine} />
    </div>
  );
}

export interface SakinahBodyProps {
  data: InvitationData;
  titles: TemplateSectionTitles;
  opened: boolean;
  inert: boolean;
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

export function SakinahBody({
  data,
  titles,
  inert,
  parts,
  calendarUrl,
  quoteText,
  quoteRef,
  greeting,
  intro,
  eventTitles,
  copyText,
  downloadQris,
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
}: SakinahBodyProps) {
  const { bride, groom } = data.couple;
  // Kalender mini mengikuti Tanggal Acara dari form admin (data.event.date).
  const miniCalendar = buildMiniCalendar(data.event.date);

  const renderPerson = (
    person: typeof bride,
    role: string,
    cardVariant: "jasmine" | "akadCompact",
    illustration: string
  ) => (
    <article className={`${styles.panel} ${styles.personCard}`} data-reveal="scale">
      <CardArt variant={cardVariant} />
      <GirihCrest className={styles.cardCrest} />
      {/* Syar'i: ilustrasi tanpa wajah, bukan foto mempelai */}
      <div className={styles.personIllustration}>
        <Image
          src={illustration}
          alt={`Ilustrasi syari ${role.toLowerCase()} tanpa wajah`}
          fill
          sizes="172px"
          className={styles.personIllustrationImg}
        />
      </div>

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
      <GirihCrest className={styles.cardCrestBottom} />
    </article>
  );

  const eventDateSplit = splitDisplayDate(data.event.displayDate);

  const renderEvent = (title: string, time: string, cardVariant: "medallionWide" | "akad") => (
    <article className={`${styles.panel} ${styles.eventCard}`} data-reveal>
      <CardArt variant={cardVariant} />
      <GirihCrest className={styles.cardCrest} />
      <p className={styles.eventTitle}>{title}</p>
      <p className={styles.eventWeekday}>{data.event.day}</p>
      {eventDateSplit ? (
        <>
          <p className={styles.eventDayBig} data-countup>{eventDateSplit.dayNum}</p>
          <p className={styles.eventMonthYear}>{eventDateSplit.monthYear}</p>
        </>
      ) : (
        <p className={styles.eventDate}>{data.event.displayDate}</p>
      )}
      {time ? <p className={styles.eventTime}>Pukul : {time}</p> : null}
      <div className={styles.eventIconRule} aria-hidden="true">
        <span className={styles.eventRuleLine} />
        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2.5c3.2 2.6 5.5 5.2 5.5 8.7V21h-3.2v-7.4a2.3 2.3 0 0 0-4.6 0V21H6.5v-9.8c0-3.5 2.3-6.1 5.5-8.7Z" />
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
          className={styles.emeraldBtn}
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
      <GirihCrest className={styles.cardCrestBottom} />
    </article>
  );

  const renderPayment = (pay: InvitationPayment, index: number) => {
    const qrisImage = pay.images?.qrisImage || "";
    return (
      <article className={`${styles.panel} ${styles.giftCard}`} key={pay.id || index} data-reveal>
        <CardArt variant="gift" />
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
            <p className={styles.giftAddress}>{pay.address}</p>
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
      {/* Backdrop sticky girih-melati pucat mengikuti scroll */}
      <div className={styles.stickyBackdrop} aria-hidden="true" />

      {/* 1. Hero & hitung mundur (landscape ruang akad) */}
      <header className={styles.hero}>
        <div className={styles.heroBg} aria-hidden="true" />
        <p className={styles.heroMiniMono} aria-hidden="true">
          <CoupleLogo logo={data.media.logo} mode={data.media.logoMode} groomName={groom.shortName} brideName={bride.shortName} theme="monogram-sakinah" height={56} />
        </p>
        <p className={styles.eyebrow}>Hitung Mundur</p>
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

      {/* 2. Kutipan / ayat — medali pusaka dua rantai */}
      <section className={styles.section} data-reveal>
        <div className={styles.quoteCard}>
          <MedallionMark className={styles.quoteMedallionWm} />
          <span className={styles.quoteMark} aria-hidden="true">“</span>
          <p className={styles.quoteText}>{quoteText}</p>
          {quoteRef ? <span className={styles.quoteBadge}>{quoteRef}</span> : null}
        </div>
      </section>

      {/* 3. Profil mempelai — band emerald + melati sudut, tanpa foto */}
      <section className={`${styles.section} ${styles.sectionEmeraldDark}`}>
        <span className={styles.elemJasmineTRDark} aria-hidden="true" />
        <span className={styles.elemJasmineBLDark} aria-hidden="true" />
        <SectionDivider />
        <p className={styles.eyebrow}>{titles.couple[0]}</p>
        <h2 className={styles.title}>{titles.couple[1]}</h2>
        <p className={styles.greeting}>{greeting}</p>
        <p className={styles.copy}>{intro}</p>
        <div className={styles.personGrid}>
          {renderPerson(bride, "Mempelai Wanita", "jasmine", "/templates/monogram-sakinah/ilustrasi-wanita-syari.webp")}
          {/* & khas tema: melati dan medali 2D menyatu dengan huruf, terang
              kontras di band gelap emerald, tanpa lingkaran/card */}
          <Image
            className={styles.ampArt}
            src="/templates/monogram-sakinah/elements/ampersand.webp"
            alt=""
            aria-hidden="true"
            width={420}
            height={416}
            unoptimized
          />
          {renderPerson(groom, "Mempelai Pria", "akadCompact", "/templates/monogram-sakinah/ilustrasi-pria-syari.webp")}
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
                <article className={`${styles.panel} ${styles.storyCard}`}>
                  <CardArt variant="chapter" chapterNum={String(i + 1).padStart(2, "0")} />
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
          <span className={styles.elemJasmineSmallTR} aria-hidden="true" />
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

      {/* 5. Acara — band emerald + melati kiri-atas */}
      <section className={`${styles.section} ${styles.sectionEmeraldDark}`}>
        <span className={styles.elemJasmineTL} aria-hidden="true" />
        <SectionDivider />
        <p className={styles.eyebrow}>{titles.events[0]}</p>
        <h2 className={styles.title}>{titles.events[1]}</h2>
        <div className={styles.eventGrid}>
          {renderEvent(eventTitles[0], data.event.akad.time, "medallionWide")}
          {renderEvent(eventTitles[1], data.event.resepsi.time, "akad")}
        </div>
      </section>

      {/* 6. Live streaming kondisional — pedimen medali dua rantai */}
      {data.event.livestream.url ? (
        <section className={styles.section}>
          <SectionDivider />
          <p className={styles.eyebrow}>{titles.livestream[0]}</p>
          <h2 className={styles.title}>{titles.livestream[1]}</h2>
          <span className={styles.elemMedallionTopBar} aria-hidden="true" />
          <div className={styles.liveCard} data-reveal>
            <CardArt variant="medallion" />
            <span className={styles.liveBadge}>
              <span className={styles.liveDot} aria-hidden="true" />
              Siaran Langsung
            </span>
            {data.event.day || data.event.displayDate ? (
              <p className={styles.eventDate}>
                {[data.event.day, data.event.displayDate].filter(Boolean).join(", ")}
              </p>
            ) : null}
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

      {/* Galeri sengaja tidak dirender: syar'i tanpa foto wajah dan
          capabilities monogram-sakinah gallery=false. */}

      {/* 8. Amplop digital — melati kanan-atas, medali dasar kartu */}
      {data.payment.length > 0 ? (
        <section className={styles.section}>
          <span className={styles.elemJasmineSmallTR} aria-hidden="true" />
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
        <span className={styles.elemJasmineBL} aria-hidden="true" />
        <SectionDivider />
        <p className={styles.eyebrow}>{titles.rsvp[0]}</p>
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

      {/* 10. Penutup — frame girih-melati */}
      {/* Penutup Finale — footer full tinggi layar handphone seperti V1:
          monogram + garis + teks kehormatan langsung di bawah garis,
          "Kami yang berbahagia" + nama tepat di tengah section, logo di bawah. */}
      <footer className={styles.closing}>
        <div className={styles.closingBg} aria-hidden="true" />
        <div className={styles.closingTop}>
          <p className={styles.closingMonogram} aria-hidden="true">
            <CoupleLogo logo={data.media.logo} mode={data.media.logoMode} groomName={groom.shortName} brideName={bride.shortName} theme="monogram-sakinah" height={72} color="#fff" />
          </p>
          <SectionDivider />
          <p className={`${styles.copy} ${styles.closingCopy}`}>
            Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i
            berkenan hadir dan memberikan doa restu.
          </p>
        </div>
        <div className={styles.closingMiddle}>
          <p className={`${styles.eyebrow} ${styles.closingEyebrow}`}>Kami yang berbahagia</p>
          <p className={styles.closingNames}>
            {bride.shortName} <span>&amp;</span> {groom.shortName}
          </p>
        </div>
        <div className={styles.closingBottom}>
          <SectionDivider />
          <div className={styles.finePrint}>
            <span>Undangan digital oleh</span>
            <BrandLogo tone="putih" height={72} />
          </div>
        </div>
      </footer>
    </main>
  );
}
