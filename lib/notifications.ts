/**
 * Aturan notifikasi in-app Tahap 7 sebagai fungsi murni.
 *
 * Notifikasi hanya tersimpan di aplikasi (panel lonceng dashboard).
 * Tidak ada email/WhatsApp yang dikirim — belum ada provider, dan UI
 * tidak boleh mengklaim terkirim. Generator (lib/server-notifications)
 * memberi snapshot akun ke sini; hasil berupa draft dengan dedupe_key
 * stabil agar generator idempoten: menjalankan berkali-kali tidak
 * menggandakan notifikasi yang sama.
 */

export type NotificationKind =
  | "trial_expiring_48h"
  | "trial_expired"
  | "credit_low"
  | "credit_empty"
  | "credit_lot_expiring_30d"
  | "invitation_expiring_30d"
  | "invitation_expiring_7d"
  | "order_pending_old";

export type NotificationDraft = {
  kind: NotificationKind;
  severity: "info" | "warning" | "critical";
  title: string;
  body: string;
  href: string;
  dedupeKey: string;
};

export type NotificationSnapshot = {
  accountKind: "personal" | "vendor" | null;
  /** Undangan trial yang belum upgrade (entitlement masih trial). */
  trialInvitation: {
    id: string;
    slug: string;
    expiresAt: string | null;
  } | null;
  /** True bila akun sudah berbayar (plan/kredit/paket) — trial tidak diingatkan. */
  hasPaidEntitlement: boolean;
  /** Vendor: saldo kredit tersedia + riwayat lot. */
  credit: {
    available: number;
    hasHistory: boolean;
    lots: { id: string; creditsRemaining: number; expiresAt: string | null }[];
  } | null;
  /** Undangan berbayar (paket pribadi/vendor) yang masih hidup. */
  paidInvitations: {
    id: string;
    slug: string;
    expiresAt: string | null;
  }[];
  /** Order menunggu pembayaran. */
  pendingOrders: {
    id: string;
    createdAt: string;
    expiresAt: string | null;
    productCode: string | null;
    productType?: string | null;
  }[];
};

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function parseTime(value: string | null | undefined): number | null {
  if (!value) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

function dateKey(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

function monthKey(now: Date): string {
  return now.toISOString().slice(0, 7);
}

function daysLabel(ms: number): string {
  const days = Math.ceil(ms / DAY);
  if (days <= 1) return "kurang dari 1 hari";
  return `${days} hari`;
}

/**
 * Evaluasi semua ambang untuk satu akun. Ambang persis seperti
 * kesepakatan Tahap 7: trial <=48 jam / kedaluwarsa belum upgrade,
 * kredit <=2 dan 0, lot kredit <=30 hari, undangan berbayar <=30 dan
 * <=7 hari, order pending lebih dari 24 jam.
 */
export function evaluateNotifications(
  snapshot: NotificationSnapshot,
  now: Date = new Date()
): NotificationDraft[] {
  const drafts: NotificationDraft[] = [];
  const nowMs = now.getTime();

  // --- Trial -------------------------------------------------------
  if (snapshot.trialInvitation && !snapshot.hasPaidEntitlement) {
    const expires = parseTime(snapshot.trialInvitation.expiresAt);
    const slug = snapshot.trialInvitation.slug;
    if (expires !== null) {
      const remaining = expires - nowMs;
      if (remaining > 0 && remaining <= 48 * HOUR) {
        drafts.push({
          kind: "trial_expiring_48h",
          severity: "warning",
          title: "Trial hampir berakhir",
          body: `Undangan trial /${slug} berakhir ${daysLabel(remaining)} lagi. Upgrade untuk menghidupkan undangan yang sama, membuka RSVP & ucapan, video, dan musik.`,
          href: "/dashboard",
          dedupeKey: `trial_expiring_48h:${snapshot.trialInvitation.id}:${dateKey(expires)}`,
        });
      } else if (remaining <= 0 && remaining >= -14 * DAY) {
        // Hanya 14 hari pertama setelah kedaluwarsa agar akun lama
        // tidak dibanjiri pengingat basi saat fitur pertama aktif.
        drafts.push({
          kind: "trial_expired",
          severity: "critical",
          title: "Trial sudah kedaluwarsa",
          body: `Undangan trial /${slug} tidak bisa dibuka tamu lagi. Kamu tetap bisa preview dan edit; upgrade untuk menghidupkan kembali undangan yang sama.`,
          href: "/dashboard",
          dedupeKey: `trial_expired:${snapshot.trialInvitation.id}:${dateKey(expires)}`,
        });
      }
    }
  }

  // --- Kredit vendor ----------------------------------------------
  if (snapshot.accountKind === "vendor" && snapshot.credit?.hasHistory) {
    const { available, lots } = snapshot.credit;
    if (available === 0) {
      drafts.push({
        kind: "credit_empty",
        severity: "critical",
        title: "Kredit undangan habis",
        body: "Saldo kredit vendor 0. Undangan klien yang sudah dibuat tetap hidup, tetapi undangan baru butuh kredit. Beli kredit untuk melanjutkan.",
        href: "/dashboard",
        dedupeKey: `credit_empty:${monthKey(now)}`,
      });
    } else if (available <= 2) {
      drafts.push({
        kind: "credit_low",
        severity: "warning",
        title: "Kredit undangan hampir habis",
        body: `Sisa kredit vendor ${available}. Pertimbangkan membeli kredit sebelum klien berikutnya datang agar pembuatan undangan tidak tertunda.`,
        href: "/dashboard",
        dedupeKey: `credit_low:${available}:${monthKey(now)}`,
      });
    }
    for (const lot of lots) {
      const expires = parseTime(lot.expiresAt);
      if (expires === null || lot.creditsRemaining <= 0) continue;
      const remaining = expires - nowMs;
      if (remaining > 0 && remaining <= 30 * DAY) {
        drafts.push({
          kind: "credit_lot_expiring_30d",
          severity: "warning",
          title: "Kredit akan kedaluwarsa",
          body: `${lot.creditsRemaining} kredit berakhir ${daysLabel(remaining)} lagi. Pakai untuk undangan klien sebelum hangus; undangan yang sudah dibuat tidak ikut mati.`,
          href: "/dashboard",
          dedupeKey: `credit_lot_expiring_30d:${lot.id}:${dateKey(expires)}`,
        });
      }
    }
  }

  // --- Undangan berbayar ------------------------------------------
  for (const invitation of snapshot.paidInvitations) {
    const expires = parseTime(invitation.expiresAt);
    if (expires === null) continue;
    const remaining = expires - nowMs;
    if (remaining > 0 && remaining <= 7 * DAY) {
      drafts.push({
        kind: "invitation_expiring_7d",
        severity: "critical",
        title: "Masa aktif undangan hampir habis",
        body: `Undangan /${invitation.slug} berakhir ${daysLabel(remaining)} lagi. Perpanjang/upgrade agar tamu tetap bisa membukanya.`,
        href: "/dashboard",
        dedupeKey: `invitation_expiring_7d:${invitation.id}:${dateKey(expires)}`,
      });
    } else if (remaining > 7 * DAY && remaining <= 30 * DAY) {
      drafts.push({
        kind: "invitation_expiring_30d",
        severity: "info",
        title: "Masa aktif undangan tinggal sebulan",
        body: `Undangan /${invitation.slug} berakhir ${daysLabel(remaining)} lagi. Siapkan perpanjangan bila acara masih berjalan setelah tanggal itu.`,
        href: "/dashboard",
        dedupeKey: `invitation_expiring_30d:${invitation.id}:${dateKey(expires)}`,
      });
    }
  }

  // --- Order pending: ingatkan sebelum deadline (Batch 3) ----------
  for (const order of snapshot.pendingOrders) {
    const created = parseTime(order.createdAt);
    if (created === null) continue;
    const expires = parseTime(order.expiresAt);
    if (expires !== null && expires <= nowMs) continue; // sudah kedaluwarsa
    const nearDeadline = expires !== null && expires - nowMs <= 24 * HOUR;
    if (nearDeadline || nowMs - created > 24 * HOUR) {
      const deadline = expires !== null
        ? new Intl.DateTimeFormat("id-ID", {
            timeZone: "Asia/Jakarta",
            day: "numeric", month: "long", year: "numeric",
            hour: "2-digit", minute: "2-digit",
          }).format(new Date(expires)) + " WIB"
        : null;
      drafts.push({
        kind: "order_pending_old",
        severity: nearDeadline ? "warning" : "info",
        title: "Order menunggu pembayaran",
        body: deadline
          ? `Order ${order.productCode || "paket/plan"} menunggu pembayaran sampai ${deadline}. Selesaikan pembayaran dan tandai sudah transfer sebelum batas itu; setelahnya order kedaluwarsa.`
          : `Order ${order.productCode || "paket/plan"} masih menunggu pembayaran. Selesaikan pembayaran atau batalkan order ini.`,
        href: order.productType === "vendor_credit" ? "/dashboard/kredit" : "/dashboard/paket",
        dedupeKey: `order_pending_old:${order.id}`,
      });
    }
  }

  return drafts;
}

export function notificationPayload(row: Record<string, unknown>) {
  return {
    id: row.id,
    kind: row.kind,
    severity: row.severity,
    title: row.title,
    body: row.body,
    href: row.href,
    readAt: row.read_at ?? null,
    createdAt: row.created_at,
  };
}
