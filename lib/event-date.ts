// Event dates are stored as a plain calendar date (YYYY-MM-DD) plus free-text
// times such as "08.00 WIB" / "16.00 - 20.00 WIB". `new Date("2026-09-26")`
// is midnight UTC (07.00 WIB), which made countdowns end seven hours late
// and depended on the guest's timezone. Always anchor the event in WIB.
const WIB_OFFSET = "+07:00";

function parseTimeText(timeText?: string | null): { hour: number; minute: number } | null {
  if (!timeText) return null;
  const match = String(timeText).match(/(\d{1,2})[.:](\d{2})/);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

export function parseWeddingDate(dateValue?: string | null, timeText?: string | null): Date {
  const raw = String(dateValue ?? "").trim();
  const datePart = raw.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (datePart) {
    // Respect an explicit non-midnight time with timezone if one was stored;
    // a bare date (or midnight) gets the akad time in WIB instead.
    const explicit = raw.match(/T(\d{2}):(\d{2})/);
    const hasExplicitTime = explicit && (explicit[1] !== "00" || explicit[2] !== "00");
    if (!hasExplicitTime) {
      const time = parseTimeText(timeText) ?? { hour: 0, minute: 0 };
      const hh = String(time.hour).padStart(2, "0");
      const mm = String(time.minute).padStart(2, "0");
      return new Date(`${datePart[1]}-${datePart[2]}-${datePart[3]}T${hh}:${mm}:00${WIB_OFFSET}`);
    }
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? new Date(NaN) : parsed;
}

export interface MiniCalendar {
  year: number;
  /** 0-based month index (0 = Januari). */
  month: number;
  monthName: string;
  /** Event day-of-month taken verbatim from the stored YYYY-MM-DD date. */
  day: number;
  weekdayName: string;
  /** "26 September 2026" — derived from the same stored date, never free text. */
  displayDate: string;
  /** Monday-first cells; null = leading blank before the 1st. */
  cells: (number | null)[];
}

const MONTHS_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const WEEKDAYS_ID = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

/**
 * Build the mini calendar for the event month from the date chosen in the
 * admin form (`event.date`, stored as YYYY-MM-DD). Everything shown — month,
 * marked day, weekday, caption — is derived from that one value so the
 * calendar can never disagree with the form, even if the free-text
 * displayDate/day fields were edited manually. Computed in UTC so the
 * guest's timezone cannot shift the marked day. Returns null for a missing
 * or non-existent date (e.g. 2027-02-29).
 */
export function buildMiniCalendar(dateValue?: string | null): MiniCalendar | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/.exec(String(dateValue ?? "").trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  const firstWeekday = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return {
    year,
    month,
    monthName: MONTHS_ID[month],
    day,
    weekdayName: WEEKDAYS_ID[probe.getUTCDay()],
    displayDate: `${day} ${MONTHS_ID[month]} ${year}`,
    cells: [
      ...Array.from({ length: firstWeekday }, () => null),
      ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
    ],
  };
}

function formatUtc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}

export function googleCalendarUrl(opts: {
  title: string;
  start: Date;
  location?: string;
  details?: string;
  durationHours?: number;
}): string {
  const params = new URLSearchParams({ action: "TEMPLATE", text: opts.title });
  if (!Number.isNaN(opts.start.getTime())) {
    const end = new Date(opts.start.getTime() + (opts.durationHours ?? 2) * 3600000);
    params.set("dates", `${formatUtc(opts.start)}/${formatUtc(end)}`);
    params.set("ctz", "Asia/Jakarta");
  }
  if (opts.location) params.set("location", opts.location);
  if (opts.details) params.set("details", opts.details);
  return `https://www.google.com/calendar/render?${params.toString()}`;
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === "object" ? (v as Rec) : {});

// Fill in safe defaults so incomplete invitation data renders empty
// sections instead of crashing a template (music.replace, payment.map,
// story.map, displayDate.split, empty next/image src, ...).
export function withInvitationDefaults<T>(input: T): T {
  const data = rec(input);
  const couple = rec(data.couple);
  const event = rec(data.event);
  const media = rec(data.media);
  const noPhoto = media.photoMode === "no-photo";
  const person = (raw: unknown) => {
    const p = rec(raw);
    const parents = rec(p.parents);
    const instagram = rec(p.instagram);
    return {
      shortName: str(p.shortName),
      fullName: str(p.fullName),
      label: str(p.label),
      parents: { father: str(parents.father), mother: str(parents.mother) },
      instagram: { username: str(instagram.username), url: str(instagram.url) },
      photo: noPhoto ? "" : str(p.photo),
    };
  };
  return {
    ...data,
    couple: { bride: person(couple.bride), groom: person(couple.groom) },
    event: {
      date: str(event.date),
      displayDate: str(event.displayDate),
      day: str(event.day),
      coverEyebrow: str(event.coverEyebrow) || undefined,
      locationName: str(event.locationName),
      locationCity: str(event.locationCity),
      mapsUrl: str(event.mapsUrl),
      akad: {
        title: str(rec(event.akad).title) || undefined,
        time: str(rec(event.akad).time),
      },
      resepsi: {
        title: str(rec(event.resepsi).title) || undefined,
        time: str(rec(event.resepsi).time),
      },
      livestream: { time: str(rec(event.livestream).time), url: str(rec(event.livestream).url) },
    },
    media: {
      ...media,
      music: str(media.music),
      heroVideo: noPhoto ? "" : str(media.heroVideo),
      logo: str(media.logo),
      logoMode: media.logoMode === "auto" || media.logoMode === "upload" ? media.logoMode : undefined,
      openingPhoto: noPhoto ? "" : str(media.openingPhoto),
      galleryVideo: noPhoto ? "" : str(media.galleryVideo),
      photoMode: noPhoto ? "no-photo" : "with-photo",
      quote: media.quote && typeof media.quote === "object" ? { ...(media.quote as Rec), background: noPhoto ? "" : str((media.quote as Rec).background) } : media.quote,
      story: arr(media.story).map((raw) => {
        const s = rec(raw);
        return {
          src: noPhoto ? "" : str(s.src),
          subtitle: str(s.subtitle),
          title: str(s.title) || undefined,
          year: str(s.year) || undefined,
        };
      }),
      gallery: noPhoto ? [] : arr(media.gallery)
        .map((raw) => {
          const g = rec(raw);
          return { src: str(g.src), isLandscape: Boolean(g.isLandscape) };
        })
        .filter((g) => g.src),
    },
    payment: arr(data.payment),
  } as T;
}
