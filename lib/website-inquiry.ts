export const INQUIRY_EVENT_TYPES = [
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

  return {
    eventType: eventType as InquiryEventType,
    sourcePath: normalizeSourcePath(root.sourcePath),
    targetKey: normalizeTargetKey(root.targetKey),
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
