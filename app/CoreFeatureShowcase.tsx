"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { buildMiniCalendar } from "@/lib/event-date";
import type { DemoFeatureSnapshot } from "@/lib/demo-feature-snapshot";
import styles from "./page.module.css";

export type CoreFeatureKey = "rsvp" | "gift" | "media" | "event";

function StageTopBar({ note }: { note: string }) {
  return (
    <div className={styles.featureStageBar}>
      <span className={styles.featureStageTag}>
        <i className={styles.featureStageDot} aria-hidden="true" />
        {note}
      </span>
      <Link href="/demo/sogan-keraton" className={styles.featureDemoLink}>
        Lihat demo →
      </Link>
    </div>
  );
}

function RsvpPreview({ snapshot }: { snapshot: DemoFeatureSnapshot }) {
  const [choice, setChoice] = useState<"Hadir" | "Tidak Hadir">("Hadir");
  const hadirCount = choice === "Hadir" ? snapshot.stats.hadir : snapshot.stats.hadir - 1;
  const tidakCount = choice === "Tidak Hadir" ? snapshot.stats.tidak + 1 : snapshot.stats.tidak;
  const wish = snapshot.wishes[0];
  const initial = (wish?.name.trim().charAt(0) || "K").toUpperCase();

  return (
    <div className={styles.featureStage}>
      <StageTopBar note={`Demo · ${snapshot.coupleLabel}`} />
      <div className={styles.demoRsvpBox}>
        <div className={styles.demoStatRow}>
          <span className={styles.demoStatPill}>
            <strong>{hadirCount}</strong> Hadir
          </span>
          <span className={styles.demoStatPill}>
            <strong>{tidakCount}</strong> Berhalangan
          </span>
        </div>
        <div className={styles.demoChoiceRow} role="radiogroup" aria-label="Pratinjau pilihan kehadiran">
          {(["Hadir", "Tidak Hadir"] as const).map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={choice === option}
              className={`${styles.demoChoiceBtn} ${choice === option ? styles.demoChoiceBtnActive : ""}`}
              onClick={() => setChoice(option)}
            >
              {option}
            </button>
          ))}
        </div>
        {wish && (
          <div className={styles.demoWishCard}>
            <span className={styles.demoWishAvatar} aria-hidden="true">
              {initial}
            </span>
            <div className={styles.demoWishCopy}>
              <strong>{wish.name}</strong>
              <p>{wish.message}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function GiftPreview({ snapshot }: { snapshot: DemoFeatureSnapshot }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);
  const pay = snapshot.payment;
  const seal = snapshot.coupleLabel
    .split("&")
    .map((p) => p.trim().charAt(0))
    .filter(Boolean)
    .join("");
  const accountNo = pay.accountNumber || "1234567890";

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(accountNo).catch(() => {});
    }
    setCopied(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className={styles.featureStage}>
      <StageTopBar note={`Amplop · ${snapshot.coupleLabel}`} />
      <div className={styles.demoGiftSplit}>
        <div className={styles.demoGiftCard}>
          <div className={styles.demoGiftHead}>
            <span className={styles.demoWaxSeal} aria-hidden="true">
              {seal || "RG"}
            </span>
            <div>
              <strong className={styles.demoGiftBank}>{pay.bank || "BCA"}</strong>
              {pay.holderName && (
                <span className={styles.demoGiftHolder}>a.n. {pay.holderName}</span>
              )}
            </div>
          </div>
          <p className={styles.demoAccountNo}>{accountNo}</p>
          <button
            type="button"
            className={styles.demoCopyBtn}
            onClick={handleCopy}
          >
            {copied ? "✓ Nomor tersalin" : "Salin Rekening"}
          </button>
        </div>
        <div className={styles.demoQrisCard}>
          <div className={styles.demoQrisImgWrap}>
            <Image
              src={snapshot.qrisImage}
              alt="Contoh QRIS amplop digital demo"
              fill
              sizes="96px"
              style={{ objectFit: "cover" }}
            />
          </div>
          <span className={styles.demoQrisLabel}>QRIS Siap Unduh</span>
        </div>
      </div>
    </div>
  );
}

function MediaPreview({ snapshot }: { snapshot: DemoFeatureSnapshot }) {
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      if (audio) audio.pause();
    };
  }, []);

  const toggleAudio = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    audio
      .play()
      .then(() => setPlaying(true))
      .catch(() => setPlaying(false));
  };

  return (
    <div className={styles.featureStage}>
      <StageTopBar note="Aset Demo Asli" />
      <audio
        ref={audioRef}
        src={snapshot.music}
        preload="none"
        loop
        onEnded={() => setPlaying(false)}
      />
      <div className={styles.demoMediaWrap}>
        <div className={styles.demoMediaGrid}>
          <div className={styles.demoStoryTile}>
            <Image
              src={snapshot.story.src}
              alt="Cuplikan kisah demo undangan"
              fill
              sizes="(max-width: 760px) 60vw, 240px"
              style={{ objectFit: "cover" }}
            />
            <div className={styles.demoStoryScrim}>
              <span>Bab 01 · Kisah</span>
              <p>{snapshot.story.subtitle}</p>
            </div>
          </div>
          <div className={styles.demoGalleryCol}>
            {snapshot.gallery.slice(0, 2).map((item, idx) => (
              <div className={styles.demoGalleryTile} key={item.src || idx}>
                <Image
                  src={item.src}
                  alt={`Foto galeri demo ${idx + 1}`}
                  fill
                  sizes="120px"
                  style={{ objectFit: "cover" }}
                />
              </div>
            ))}
          </div>
        </div>
        <div className={styles.demoMediaBar}>
          <button
            type="button"
            className={`${styles.demoAudioBtn} ${playing ? styles.demoAudioBtnPlaying : ""}`}
            onClick={toggleAudio}
            aria-pressed={playing}
          >
            <span className={styles.demoAudioIcon} aria-hidden="true">
              {playing ? "❚❚" : "▶"}
            </span>
            {playing ? "Jeda musik demo" : "Putar musik latar"}
          </button>
          <Link href="/katalog?tag=Tanpa%20Foto" className={styles.demoSyariPill}>
            Opsi tanpa foto →
          </Link>
        </div>
      </div>
    </div>
  );
}

const SAMPLE_GUESTS = ["Tamu Undangan", "Budi & Pasangan"] as const;

function EventPreview({ snapshot }: { snapshot: DemoFeatureSnapshot }) {
  const [guestIdx, setGuestIdx] = useState(0);
  const calendar = buildMiniCalendar(snapshot.event.date);
  const guestName = SAMPLE_GUESTS[guestIdx];
  const weekDays = ["S", "S", "R", "K", "J", "S", "M"];
  const eventDay = calendar?.day ?? 27;
  // Tampilkan 1 minggu yang memuat hari acara agar tetap padat di kartu kecil.
  const eventRowCells = (() => {
    if (!calendar) return [22, 23, 24, 25, 26, 27, 28];
    const idx = calendar.cells.findIndex((c) => c === calendar.day);
    const start = Math.max(0, Math.floor(idx / 7) * 7);
    return calendar.cells.slice(start, start + 7);
  })();

  return (
    <div className={styles.featureStage}>
      <StageTopBar note={`${snapshot.event.locationCity} · Demo`} />
      <div className={styles.demoEventWrap}>
        <div className={styles.demoGuestStrip}>
          <div className={styles.demoGuestText}>
            <span>Kepada Yth. Bapak/Ibu/Saudara/i</span>
            <strong>{guestName}</strong>
          </div>
          <button
            type="button"
            className={styles.demoGuestToggle}
            onClick={() => setGuestIdx((i) => (i + 1) % SAMPLE_GUESTS.length)}
          >
            Ganti nama
          </button>
        </div>
        <div className={styles.demoEventSplit}>
          <div className={styles.demoCalCard}>
            <span className={styles.demoCalMonth}>
              {calendar ? `${calendar.monthName} ${calendar.year}` : snapshot.event.displayDate}
            </span>
            <div className={styles.demoCalGrid} aria-hidden="true">
              {weekDays.map((d, i) => (
                <span key={`h-${i}`} className={styles.demoCalHead}>
                  {d}
                </span>
              ))}
              {eventRowCells.map((day, i) =>
                day === null ? (
                  <span key={`b-${i}`} />
                ) : (
                  <span
                    key={`d-${day}`}
                    className={`${styles.demoCalCell} ${day === eventDay ? styles.demoCalMark : ""}`}
                  >
                    {day}
                  </span>
                ),
              )}
            </div>
          </div>
          <div className={styles.demoVenueCard}>
            <strong className={styles.demoVenueName}>{snapshot.event.locationName}</strong>
            <span className={styles.demoVenueTime}>{snapshot.event.akad.time}</span>
            <div className={styles.demoVenueChips}>
              <span>📍 Peta Lokasi</span>
              <span>📅 Simpan Tanggal</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CoreFeatureStage({
  kind,
  snapshot,
}: {
  kind: CoreFeatureKey;
  snapshot: DemoFeatureSnapshot;
}) {
  if (kind === "rsvp") return <RsvpPreview snapshot={snapshot} />;
  if (kind === "gift") return <GiftPreview snapshot={snapshot} />;
  if (kind === "media") return <MediaPreview snapshot={snapshot} />;
  return <EventPreview snapshot={snapshot} />;
}
