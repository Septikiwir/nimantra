import { NextResponse } from "next/server";
import { requireWebsiteOrSuperAdmin } from "@/lib/server-auth";
import { getTemplateMeta, templateLabel } from "@/lib/templates";

type InquiryDailyRow = {
  event_date: string;
  event_type: "page_view" | "demo_click" | "package_click" | "whatsapp_click";
  source_path: string;
  target_key: string;
  utm_source: string;
  hit_count: number;
};

type LeadSummaryRow = {
  kind: "order" | "partner" | "newsletter";
  source: string;
  payload?: { pagePath?: string } | null;
  created_at: string;
};

type PromoRedemptionSummaryRow = {
  status: string;
  reserved_at: string;
};

function toIsoDateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function buildLast30DateKeys(now: Date): string[] {
  const keys: string[] = [];
  for (let offset = 29; offset >= 0; offset -= 1) {
    const dt = new Date(now);
    dt.setUTCHours(0, 0, 0, 0);
    dt.setUTCDate(dt.getUTCDate() - offset);
    keys.push(toIsoDateKey(dt));
  }
  return keys;
}

export async function GET(request: Request) {
  const auth = await requireWebsiteOrSuperAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const now = new Date();
  const dateKeys = buildLast30DateKeys(now);
  const startDateKey = dateKeys[0];
  const startIso = `${startDateKey}T00:00:00.000Z`;

  let setupRequired = false;

  const { data: inquiryRows, error: inquiryError } = await auth.supabase
    .from("website_inquiry_daily")
    .select("event_date, event_type, source_path, target_key, utm_source, hit_count")
    .gte("event_date", startDateKey)
    .order("event_date", { ascending: true });

  if (inquiryError) {
    if (/(website_inquiry_daily|does not exist|schema cache|relation)/i.test(inquiryError.message)) {
      setupRequired = true;
    } else {
      console.error("[admin/website-inquiry] read inquiry failed:", inquiryError.message);
      return NextResponse.json({ error: "Gagal memuat analitik inquiry" }, { status: 500 });
    }
  }

  // Ambil agregat non-PII form kontak/leads (hanya kind, source, created_at — tanpa nama/WA/payload).
  const { data: leadRows } = await auth.supabase
    .from("lead_submissions")
    .select("kind, source, payload, created_at")
    .gte("created_at", startIso);

  // Ambil agregat non-PII penukaran promo (hanya status & tanggal — tanpa ID akun/order).
  const { data: promoRows } = await auth.supabase
    .from("promo_redemptions")
    .select("status, reserved_at")
    .in("status", ["reserved", "consumed"])
    .gte("reserved_at", startIso);

  const dailyMap = new Map<
    string,
    {
      date: string;
      visitors: number;
      demoClicks: number;
      packageClicks: number;
      whatsappClicks: number;
      leadSubmits: number;
      promoRedeems: number;
    }
  >();
  for (const key of dateKeys) {
    dailyMap.set(key, {
      date: key,
      visitors: 0,
      demoClicks: 0,
      packageClicks: 0,
      whatsappClicks: 0,
      leadSubmits: 0,
      promoRedeems: 0,
    });
  }

  const pageMap = new Map<
    string,
    {
      sourcePath: string;
      visitors: number;
      demoClicks: number;
      packageClicks: number;
      whatsappClicks: number;
      leadSubmits: number;
      total: number;
    }
  >();
  const ensurePage = (path: string) => {
    const key = path || "/";
    let item = pageMap.get(key);
    if (!item) {
      item = {
        sourcePath: key,
        visitors: 0,
        demoClicks: 0,
        packageClicks: 0,
        whatsappClicks: 0,
        leadSubmits: 0,
        total: 0,
      };
      pageMap.set(key, item);
    }
    return item;
  };

  const templateCounts = new Map<string, { targetKey: string; label: string; clicks: number }>();
  const packageCounts = new Map<string, number>();
  const utmCounts = new Map<string, number>();

  let visitors = 0;
  let demoClicks = 0;
  let packageClicks = 0;
  let whatsappClicks = 0;

  for (const row of (inquiryRows ?? []) as InquiryDailyRow[]) {
    const hits = Number(row.hit_count) || 0;
    if (hits <= 0) continue;
    const dayBucket = dailyMap.get(row.event_date);
    const pageBucket = ensurePage(row.source_path);

    if (row.event_type === "page_view") {
      // Sesi pengunjung: dihitung terpisah dari klik agar total halaman
      // tetap berarti aktivitas, dan UTM klik tidak tercampur kunjungan.
      visitors += hits;
      if (dayBucket) dayBucket.visitors += hits;
      pageBucket.visitors += hits;
    } else if (row.event_type === "demo_click") {
      demoClicks += hits;
      if (dayBucket) dayBucket.demoClicks += hits;
      pageBucket.demoClicks += hits;
      pageBucket.total += hits;

      if (row.target_key) {
        const cleanId = row.target_key.replace(/^card:/, "").trim();
        const meta = getTemplateMeta(cleanId);
        const label = meta ? templateLabel(cleanId) : cleanId;
        const prev = templateCounts.get(cleanId) ?? { targetKey: cleanId, label, clicks: 0 };
        prev.clicks += hits;
        templateCounts.set(cleanId, prev);
      }
    } else if (row.event_type === "package_click") {
      packageClicks += hits;
      if (dayBucket) dayBucket.packageClicks += hits;
      pageBucket.packageClicks += hits;
      pageBucket.total += hits;

      if (row.target_key) {
        packageCounts.set(row.target_key, (packageCounts.get(row.target_key) ?? 0) + hits);
      }
    } else if (row.event_type === "whatsapp_click") {
      whatsappClicks += hits;
      if (dayBucket) dayBucket.whatsappClicks += hits;
      pageBucket.whatsappClicks += hits;
      pageBucket.total += hits;

      if (row.target_key.startsWith("card:")) {
        const tplId = row.target_key.replace(/^card:/, "").trim();
        if (tplId) {
          const meta = getTemplateMeta(tplId);
          const label = meta ? templateLabel(tplId) : tplId;
          const prev = templateCounts.get(tplId) ?? { targetKey: tplId, label, clicks: 0 };
          prev.clicks += hits;
          templateCounts.set(tplId, prev);
        }
      } else if (row.target_key.startsWith("paket:")) {
        const pkgName = row.target_key.replace(/^paket:/, "").trim();
        if (pkgName) {
          packageCounts.set(pkgName, (packageCounts.get(pkgName) ?? 0) + hits);
        }
      }
    }

    if (row.utm_source && row.event_type !== "page_view") {
      utmCounts.set(row.utm_source, (utmCounts.get(row.utm_source) ?? 0) + hits);
    }
  }

  let leadSubmits = 0;
  let orderLeads = 0;
  let partnerLeads = 0;
  let newsletterLeads = 0;
  for (const lead of (leadRows ?? []) as LeadSummaryRow[]) {
    leadSubmits += 1;
    if (lead.kind === "partner") partnerLeads += 1;
    else if (lead.kind === "newsletter") newsletterLeads += 1;
    else if (lead.kind === "order") orderLeads += 1;
    const dayKey = typeof lead.created_at === "string" ? lead.created_at.slice(0, 10) : "";
    const dayBucket = dailyMap.get(dayKey);
    if (dayBucket) dayBucket.leadSubmits += 1;
    const sourcePages: Record<string, string> = {
      landing: "/", "landing-cta": "/", "about-us": "/about-us",
      "contact-us": "/contact-us", vendor: "/vendor", footer: "/",
    };
    const pagePath = lead.payload?.pagePath;
    const sourcePath = pagePath?.startsWith("/") ? pagePath.slice(0, 120) : (sourcePages[lead.source] ?? "/");
    const pageBucket = ensurePage(sourcePath);
    pageBucket.leadSubmits += 1;
    pageBucket.total += 1;
  }

  let promoRedeems = 0;
  for (const promo of (promoRows ?? []) as PromoRedemptionSummaryRow[]) {
    promoRedeems += 1;
    const dayKey = typeof promo.reserved_at === "string" ? promo.reserved_at.slice(0, 10) : "";
    const dayBucket = dailyMap.get(dayKey);
    if (dayBucket) dayBucket.promoRedeems += 1;
  }

  return NextResponse.json({
    setupRequired,
    periodDays: 30,
    summary: {
      visitors,
      demoClicks,
      packageClicks,
      whatsappClicks,
      leadSubmits,
      orderLeads,
      partnerLeads,
      newsletterLeads,
      promoRedeems,
    },
    dailySeries: Array.from(dailyMap.values()),
    bySourcePage: Array.from(pageMap.values())
      .sort((a, b) => b.visitors + b.total - (a.visitors + a.total))
      .slice(0, 15),
    byTemplate: Array.from(templateCounts.values())
      .sort((a, b) => b.clicks - a.clicks)
      .slice(0, 15),
    byPackage: Array.from(packageCounts.entries())
      .map(([name, clicks]) => ({ name, clicks }))
      .sort((a, b) => b.clicks - a.clicks),
    byUtm: Array.from(utmCounts.entries())
      .map(([utmSource, clicks]) => ({ utmSource, clicks }))
      .sort((a, b) => b.clicks - a.clicks),
  });
}
