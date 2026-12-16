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
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

// Fill in safe defaults so incomplete invitation data renders empty
// sections instead of crashing a template (music.replace, payment.map,
// story.map, displayDate.split, empty next/image src, ...).
export function withInvitationDefaults<T>(input: T): T {
  const data = (input ?? {}) as Record<string, any>;
  const person = (p: any) => ({
    shortName: str(p?.shortName),
    fullName: str(p?.fullName),
    label: str(p?.label),
    parents: { father: str(p?.parents?.father), mother: str(p?.parents?.mother) },
    instagram: { username: str(p?.instagram?.username), url: str(p?.instagram?.url) },
    photo: str(p?.photo),
  });
  return {
    ...data,
    couple: { bride: person(data.couple?.bride), groom: person(data.couple?.groom) },
    event: {
      date: str(data.event?.date),
      displayDate: str(data.event?.displayDate),
      day: str(data.event?.day),
      locationName: str(data.event?.locationName),
      locationCity: str(data.event?.locationCity),
      mapsUrl: str(data.event?.mapsUrl),
      akad: { time: str(data.event?.akad?.time) },
      resepsi: { time: str(data.event?.resepsi?.time) },
      livestream: { time: str(data.event?.livestream?.time), url: str(data.event?.livestream?.url) },
    },
    media: {
      ...data.media,
      music: str(data.media?.music),
      heroVideo: str(data.media?.heroVideo),
      logo: str(data.media?.logo),
      openingPhoto: str(data.media?.openingPhoto),
      galleryVideo: str(data.media?.galleryVideo),
      story: arr<any>(data.media?.story).map((s) => ({
        src: str(s?.src),
        subtitle: str(s?.subtitle),
        title: str(s?.title) || undefined,
        year: str(s?.year) || undefined,
      })),
      gallery: arr<any>(data.media?.gallery)
        .map((g) => ({ src: str(g?.src), isLandscape: Boolean(g?.isLandscape) }))
        .filter((g) => g.src),
    },
    payment: arr<any>(data.payment),
  } as T;
}
