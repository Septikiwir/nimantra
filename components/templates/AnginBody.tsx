"use client";

/**
 * AnginBody — body khusus Angin Samudra versi baru di bawah AnginScene
 * (sampul/opening tidak disentuh di sini). Consumes InvitationEngine's live
 * state, RSVP/wish handlers, copy/QR helpers, and lightbox callback directly.
 */

import Image from "next/image";
import type { FormEvent, RefObject } from "react";
import type { InvitationData, InvitationPayment } from "@/lib/invitation-data";
import type { TemplateSectionTitles } from "@/lib/templates";
import styles from "./anginBody.module.css";

type Wish = { id: string; name: string; message: string; created_at: string };

function isVideoUrl(url: string): boolean {
  return /\.(mp4|webm|mov)(\?|#|$)/i.test(url);
}


const MONTHS_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function parseDateParts(value: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || "");
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function splitDisplayDate(displayDate: string): { dayNum: string; monthYear: string } | null {
  const m = displayDate.trim().match(/^(\d{1,2})\s+(.+)$/);
  if (!m) return null;
  return { dayNum: m[1], monthYear: m[2].toUpperCase() };
}

function CompassMedallion({ className }: { className?: string }) {
  // Medali kompas angin orisinal gaya engraving: 8 arah mata angin
  return (
    <svg className={className} viewBox="0 0 160 160" fill="none" aria-hidden="true">
      <g stroke="#2c4a63" strokeLinecap="round" strokeLinejoin="round">
        {/* 8 outer cardinal & diagonal solar rays */}
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <g key={deg} transform={`rotate(${deg} 80 80)`}>
            <path d="M80 6 L88 32 L80 42 L72 32 Z" strokeWidth="1.35" fill="#c05f3c" fillOpacity="0.16" />
            <path d="M80 12 L80 39" stroke="#8f452a" strokeWidth="0.9" />
            {/* Secondary alternating flame ray */}
            <path
              d="M80 22 L84 36 L80 44 L76 36 Z"
              transform="rotate(22.5 80 80)"
              strokeWidth="1.05"
              fill="#2c4a63"
              fillOpacity="0.1"
            />
          </g>
        ))}
        {/* Cincin konsentris + kelopak arah mata angin */}
        <circle cx="80" cy="80" r="39" strokeWidth="1.4" />
        <circle cx="80" cy="80" r="33" stroke="#c05f3c" strokeWidth="0.95" strokeDasharray="3 2.5" />
        <circle cx="80" cy="80" r="24" strokeWidth="1.2" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <path
            key={`p-${deg}`}
            d="M80 57 Q86 67 80 74 Q74 67 80 57 Z"
            transform={`rotate(${deg} 80 80)`}
            strokeWidth="1"
            fill="#c05f3c"
            fillOpacity="0.22"
          />
        ))}
        <circle cx="80" cy="80" r="8" strokeWidth="1.25" fill="#c05f3c" fillOpacity="0.28" />
        <circle cx="80" cy="80" r="3" fill="#2c4a63" stroke="none" />
      </g>
    </svg>
  );
}

function CardArt({
  variant = "teluk",
  chapterNum,
}: {
  variant?:
    | "teluk"
    | "telukCompact"
    | "karang"
    | "kompas"
    | "kompasWide"
    | "gift"
    | "ledger"
    | "chapter"
    | "clean";
  chapterNum?: string;
}) {
  if (variant === "clean") return null;
  return (
    <span className={styles.cardArt} aria-hidden="true">
      {variant === "kompasWide" ? (
        <>
          <CompassMedallion className={styles.cardCompassWm} />
          <span className={styles.cardCompassBase} />
        </>
      ) : variant === "telukCompact" ? (
        <>
          <span className={styles.cardWatermarkTeluk} />
          <span className={styles.cardCompassBaseCompact} />
        </>
      ) : variant === "teluk" ? (
        <>
          <span className={styles.cardWatermarkTeluk} />
          <span className={styles.cardCompassBase} />
        </>
      ) : variant === "karang" ? (
        <>
          <CompassMedallion className={styles.cardCompassWm} />
          <span className={styles.cardCompassBaseCompact} />
        </>
      ) : variant === "kompas" ? (
        <>
          <CompassMedallion className={styles.cardCompassSubtleWm} />
          <span className={styles.cardCompassSubtle} />
        </>
      ) : variant === "gift" ? (
        <>
          <CompassMedallion className={styles.cardCompassSubtleWm} />
          <span className={styles.cardCompassSubtle} />
        </>
      ) : variant === "ledger" ? (
        <span className={styles.cardCoralInBR} />
      ) : variant === "chapter" ? (
        chapterNum ? <span className={styles.cardChapterNum}>{chapterNum}</span> : null
      ) : null}
    </span>
  );
}

function DiamondCrest({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 24" fill="none" aria-hidden="true">
      <path d="M4 12H23M41 12H60" stroke="#c05f3c" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M32 3L39 12L32 21L25 12Z" fill="#24435c" stroke="#e0a37e" strokeWidth="1.5" />
      <circle cx="32" cy="12" r="2.4" fill="#f3cfb4" />
    </svg>
  );
}

function SectionDivider() {
  return (
    <div className={styles.divider} aria-hidden="true">
      <span className={styles.dividerLine} />
      <DiamondCrest className={styles.crestMini} />
      <span className={styles.dividerLine} />
    </div>
  );
}

export interface AnginBodyProps {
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

export function AnginBody({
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
}: AnginBodyProps) {
  const { bride, groom } = data.couple;
  const [monoFirst = "", monoSecond = ""] = monogramText
    .split("&")
    .map((s) => s.trim());
  const sealInitials = `${monoFirst.charAt(0) || "R"}${monoSecond.charAt(0) || "G"}`;
  const calParts = parseDateParts(data.event.date);
  const dressColors = (data.dressCode?.colors ?? []).filter((c) =>
    /^#[0-9a-fA-F]{3,8}$/.test(c.trim())
  );
  const dressNote = data.dressCode?.note?.trim() || "";
  const calCells: (number | null)[] = calParts
    ? [
        ...Array.from(
          { length: (new Date(calParts.year, calParts.month, 1).getDay() + 6) % 7 },
          () => null
        ),
        ...Array.from(
          { length: new Date(calParts.year, calParts.month + 1, 0).getDate() },
          (_, i) => i + 1
        ),
      ]
    : [];

  const renderPerson = (
    person: typeof bride,
    role: string,
    cardVariant: "karang" | "telukCompact"
  ) => (
    <article className={`${styles.panel} ${styles.personCard}`} data-reveal>
      <CardArt variant={cardVariant} />
      <DiamondCrest className={styles.cardCrest} />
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
      <DiamondCrest className={styles.cardCrestBottom} />
    </article>
  );

  const eventDateSplit = splitDisplayDate(data.event.displayDate);

  const renderEvent = (title: string, time: string, cardVariant: "kompasWide" | "teluk") => (
    <article className={`${styles.panel} ${styles.eventCard}`} data-reveal>
      <CardArt variant={cardVariant} />
      <DiamondCrest className={styles.cardCrest} />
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
          className={styles.goldBtn}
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
      <DiamondCrest className={styles.cardCrestBottom} />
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
      {/* Backdrop sticky 9:16 laut pucat mengikuti scroll */}
      <div className={styles.stickyBackdrop} aria-hidden="true" />

      {/* 1. Hero & Countdown Sanctuary */}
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

      {/* 2. Kutipan / Ayat — Medali kompas bersih tanpa ornamen sudut luar */}
      <section className={styles.section} data-reveal>
        <div className={styles.quoteCard}>
          <CompassMedallion className={styles.quoteCompassWm} />
          <span className={styles.quoteMark} aria-hidden="true">“</span>
          <p className={styles.quoteText}>{quoteText}</p>
          <span className={styles.quoteBadge}>{quoteRef}</span>
        </div>
      </section>

      {/* 3. Profil Mempelai — Band gelap laut + ornamen karang sudut */}
      <section className={`${styles.section} ${styles.sectionLautDark}`}>
        <span className={styles.elemCoralTRDark} aria-hidden="true" />
        <span className={styles.elemCoralBLDark} aria-hidden="true" />
        <SectionDivider />
        <p className={styles.eyebrow}>{titles.couple[0]}</p>
        <h2 className={styles.title}>{titles.couple[1]}</h2>
        <p className={styles.greeting}>{greeting}</p>
        <p className={styles.copy}>{intro}</p>
        <div className={styles.personGrid}>
          {renderPerson(bride, "Mempelai Wanita", "karang")}
          <div className={styles.ampMedallion} aria-hidden="true">&amp;</div>
          {renderPerson(groom, "Mempelai Pria", "telukCompact")}
        </div>
      </section>

      {/* 4. Kisah Cinta — Chapter numerals bersih tanpa ornamen sudut bawah */}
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


      {/* 4b. Kalender Mini & Dress Code — Hari Berangkat Berlayar */}
      {calParts || dressColors.length > 0 || dressNote ? (
        <section className={styles.section}>
          <span className={styles.elemCoralSmallTR} aria-hidden="true" />
          <SectionDivider />
          <p className={styles.eyebrow}>{titles.calendar[0]}</p>
          <h2 className={styles.title}>{titles.calendar[1]}</h2>
          {calParts ? (
            <div
              className={`${styles.panel} ${styles.calendarCard}`}
              data-reveal
              role="img"
              aria-label={`Kalender ${MONTHS_ID[calParts.month]} ${calParts.year}, hari acara tanggal ${calParts.day}`}
            >
              <p className={styles.calendarMonth}>
                {MONTHS_ID[calParts.month]} <span>{calParts.year}</span>
              </p>
              <div className={styles.calendarGrid} aria-hidden="true">
                {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => (
                  <span key={d} className={styles.calendarHead}>{d}</span>
                ))}
                {calCells.map((day, i) =>
                  day === null ? (
                    <span key={`blank-${i}`} />
                  ) : (
                    <span
                      key={day}
                      className={`${styles.calendarDay} ${day === calParts.day ? styles.calendarDayMark : ""}`}
                    >
                      {day}
                    </span>
                  )
                )}
              </div>
              <p className={styles.copy}>
                {data.event.day} · {data.event.displayDate}
              </p>
            </div>
          ) : null}
          {dressColors.length > 0 || dressNote ? (
            <div className={`${styles.panel} ${styles.dressCard}`} data-reveal>
              <p className={styles.eyebrow}>Dress Code</p>
              {dressColors.length > 0 ? (
                <div
                  className={styles.swatchRow}
                  aria-label={`Palet warna dress code: ${dressColors.join(", ")}`}
                >
                  {dressColors.map((color) => (
                    <span
                      key={color}
                      className={styles.swatch}
                      style={{ backgroundColor: color }}
                      title={color}
                    />
                  ))}
                </div>
              ) : null}
              {dressNote ? <p className={styles.copy}>{dressNote}</p> : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* 5. Waktu & Tempat — Band gelap laut + karang sudut kiri-atas */}
      <section className={`${styles.section} ${styles.sectionLautDark}`}>
        <span className={styles.elemCoralTL} aria-hidden="true" />
        <SectionDivider />
        <p className={styles.eyebrow}>{titles.events[0]}</p>
        <h2 className={styles.title}>{titles.events[1]}</h2>
        <div className={styles.eventGrid}>
          {renderEvent(eventTitles[0], data.event.akad.time, "kompasWide")}
          {renderEvent(eventTitles[1], data.event.resepsi.time, "teluk")}
        </div>
      </section>

      {/* 6. Live Streaming — Pedimen mahkota kompas + medali kompas */}
      {data.event.livestream.url ? (
        <section className={styles.section}>
          <SectionDivider />
          <p className={styles.eyebrow}>Saksikan Bersama</p>
          <h2 className={styles.title}>Siaran Langsung</h2>
          <span className={styles.elemCompassTopBar} aria-hidden="true" />
          <div className={styles.liveCard} data-reveal>
            <CardArt variant="kompas" />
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

      {/* 7. Galeri — Ornamen karang sudut kiri-bawah membingkai foto */}
      {data.media.gallery.length > 0 || data.media.galleryVideo ? (
        <section className={styles.section}>
          <span className={styles.elemCoralBL} aria-hidden="true" />
          <SectionDivider />
          <p className={styles.eyebrow}>{titles.gallery[0]}</p>
          <h2 className={styles.title}>{titles.gallery[1]}</h2>
          {data.media.galleryVideo ? (
            <video
              src={data.media.galleryVideo}
              controls
              playsInline
              preload={preview ? "none" : "metadata"}
              poster={openingPhoto || undefined}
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

      {/* 8. Amplop Digital — Karang sudut kanan-atas & kartu mahkota/medali kompas */}
      {data.payment.length > 0 ? (
        <section className={styles.section}>
          <span className={styles.elemCoralSmallTR} aria-hidden="true" />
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

      {/* 9. RSVP & Ucapan Doa — Satu form terpadu + daftar ucapan */}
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

      {/* 10. Penutup Finale */}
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
        <p className={styles.finePrint}>Undangan digital oleh Nimantra</p>
      </footer>
    </main>
  );
}
