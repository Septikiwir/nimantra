import { isGaPublicPath } from "./google-analytics.ts";

export const INQUIRY_EVENT_TYPES = [
  "page_view",
  "demo_click",
  "package_click",
  "whatsapp_click",
] as const;

export type InquiryEventType = (typeof INQUIRY_EVENT_TYPES)[number];

export type NormalizedInquiryEvent = {
  eventType: InquiryEventType;
  sourcePath: string;
  targetKey: string;
  utmSource: string;
};

const UTM_SESSION_KEY = "ulemika:utm-source";

export function normalizeSourcePath(raw: unknown): string {
  if (typeof raw !== "string") return "/";
  const trimmed = raw.trim().split(/[?#]/, 1)[0] || "/";
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return "/";
  if (trimmed.startsWith("/admin") || trimmed.startsWith("/api") || trimmed.startsWith("/dashboard")) {
    return "/";
  }
  const clean = trimmed.replace(/[^a-zA-Z0-9\-_/]/g, "").slice(0, 120);
  return clean || "/";
}

export function normalizeTargetKey(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9\-_:/ .]/g, "")
    .slice(0, 100);
}

export function normalizeUtmSource(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 60);
}

export function normalizeInquiryPayload(input: unknown): NormalizedInquiryEvent | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const root = input as Record<string, unknown>;
  const eventType = root.eventType;
  if (
    typeof eventType !== "string" ||
    !(INQUIRY_EVENT_TYPES as readonly string[]).includes(eventType)
  ) {
    return null;
  }

  const sourcePath = normalizeSourcePath(root.sourcePath);
  // Kunjungan hanya boleh dicatat dari halaman marketing publik yang sama
  // dengan batas GA: undangan live customer, portal, admin, dan dashboard
  // tidak pernah masuk hitungan pengunjung website.
  const rawPath =
    typeof root.sourcePath === "string" ? root.sourcePath.trim().split(/[?#]/, 1)[0] : "";
  if (eventType === "page_view" && !isGaPublicPath(rawPath || "/")) return null;
  return {
    eventType: eventType as InquiryEventType,
    sourcePath,
    targetKey: eventType === "page_view" ? "" : normalizeTargetKey(root.targetKey),
    utmSource: normalizeUtmSource(root.utmSource),
  };
}

export function captureUtmSource(): string {
  if (typeof window === "undefined") return "";
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = normalizeUtmSource(params.get("utm_source"));
    if (fromUrl) {
      window.sessionStorage.setItem(UTM_SESSION_KEY, fromUrl);
      return fromUrl;
    }
    return normalizeUtmSource(window.sessionStorage.getItem(UTM_SESSION_KEY));
  } catch {
    return "";
  }
}

type GtagWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
};

/**
 * Event GA4 klik WhatsApp dengan label sumber tombol (targetKey yang
 * sama dengan analitik inquiry internal), halaman asal, dan UTM.
 * Hanya berjalan bila tag GA sudah terantre/termuat di halaman
 * marketing; di permukaan lain tidak ada dataLayer sehingga diam.
 */
function trackGaWhatsappClick(payload: {
  sourcePath: string;
  targetKey: string;
  utmSource: string;
}) {
  try {
    const w = window as GtagWindow;
    if (!Array.isArray(w.dataLayer)) return;
    if (typeof w.gtag !== "function") {
      w.gtag = function gtagStub() {
        // eslint-disable-next-line prefer-rest-params
        w.dataLayer?.push(arguments);
      } as GtagWindow["gtag"];
    }
    w.gtag?.("event", "whatsapp_click", {
      source_path: payload.sourcePath,
      button_label: payload.targetKey || "whatsapp",
      utm_source: payload.utmSource || undefined,
    });
  } catch {
    // Analitik tidak boleh menghambat klik WhatsApp.
  }
}

export function trackWebsiteInquiry(payload: {
  eventType: InquiryEventType;
  sourcePath?: string;
  targetKey?: string;
  utmSource?: string;
}) {
  if (typeof window === "undefined") return;
  const sourcePath = normalizeSourcePath(payload.sourcePath ?? window.location.pathname);
  const targetKey = normalizeTargetKey(payload.targetKey);
  const utmSource = normalizeUtmSource(payload.utmSource ?? captureUtmSource());
  const body = JSON.stringify({
    eventType: payload.eventType,
    sourcePath,
    targetKey,
    utmSource,
  });
  if (payload.eventType === "whatsapp_click") {
    trackGaWhatsappClick({ sourcePath, targetKey, utmSource });
  }

  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon("/api/metrics/inquiry", blob)) return;
    }
    void fetch("/api/metrics/inquiry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    });
  } catch {
    // Abaikan kegagalan analitik agar tidak pernah menghambat navigasi/chat pengguna.
  }
}

const VISITOR_SESSION_KEY = "ulemika:visitor-counted";

/**
 * Keputusan murni apakah kunjungan ini dihitung: hanya halaman publik,
 * belum terhitung di sesi browser ini, dan pengunjung tidak meminta
 * tidak dilacak (Do Not Track / Global Privacy Control).
 */
export function shouldCountVisitor(input: {
  pathname: string;
  alreadyCounted: boolean;
  doNotTrack?: string | null;
  globalPrivacyControl?: boolean;
}): boolean {
  if (input.alreadyCounted) return false;
  if (input.doNotTrack === "1" || input.doNotTrack === "yes") return false;
  if (input.globalPrivacyControl) return false;
  return isGaPublicPath(input.pathname);
}

/**
 * Hitung satu sesi pengunjung per sesi browser (tab), tanpa cookie dan
 * tanpa identifier: yang terkirim hanya halaman publik pertama yang
 * dibuka dan sumber UTM, lalu server menyimpannya sebagai agregat
 * harian. Pindah halaman di sesi yang sama tidak dihitung ulang,
 * sehingga angkanya adalah jumlah sesi kunjungan, bukan klik halaman.
 * Berbeda dengan GA yang baru memuat kode berat setelah aksi pertama,
 * beacon kecil ini tetap menghitung pengunjung yang langsung pergi.
 */
export function trackVisitorSessionOnce(pathname: string) {
  if (typeof window === "undefined") return;
  try {
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    const alreadyCounted =
      window.sessionStorage.getItem(VISITOR_SESSION_KEY) === "1";
    if (
      !shouldCountVisitor({
        pathname,
        alreadyCounted,
        doNotTrack: nav.doNotTrack,
        globalPrivacyControl: nav.globalPrivacyControl === true,
      })
    ) {
      return;
    }
    // Tandai sebelum mengirim agar render ganda tidak menghitung dua kali.
    window.sessionStorage.setItem(VISITOR_SESSION_KEY, "1");
    trackWebsiteInquiry({ eventType: "page_view", sourcePath: pathname });
  } catch {
    // Analitik tidak boleh mengganggu pengunjung.
  }
}

/**
 * Bangun URL WhatsApp dengan prefill yang menyebut sumber halaman & target
 * paket/tema (plus tag UTM bila pengunjung datang dari IG/TikTok/FB), agar admin
 * langsung tahu sumber inquiry ketika chat masuk.
 */
export function buildTrackedWhatsappHref(options: {
  phone: string;
  text: string;
  sourceLabel?: string;
  targetLabel?: string;
  utmSource?: string;
}): string {
  const digits = options.phone.replace(/[^0-9]/g, "");
  if (!digits) return "/contact-us";
  const parts = [options.text.trim()];
  const meta: string[] = [];
  if (options.targetLabel?.trim()) meta.push(options.targetLabel.trim());
  if (options.sourceLabel?.trim()) meta.push(`halaman ${options.sourceLabel.trim()}`);
  const cleanUtm = normalizeUtmSource(options.utmSource);
  if (cleanUtm) meta.push(`utm:${cleanUtm}`);
  const suffix = meta.length > 0 ? ` [${meta.join(" · ")}]` : "";
  return `https://wa.me/${digits}?text=${encodeURIComponent(`${parts.join(" ")}${suffix}`)}`;
}
