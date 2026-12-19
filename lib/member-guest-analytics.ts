/**
 * Helper murni Tahap D revamp dashboard member (Tamu/Share + Analitik).
 * Hanya menghitung dari data nyata yang sudah dimuat halaman; isolasi
 * data tetap ditegakkan API server per workspace/pemilik undangan.
 */

export type InvitationActivity = {
  slug: string;
  couple: string;
  hadir: number;
  tidakHadir: number;
  wishes: number;
};

/** Persentase hadir dari RSVP yang masuk; null bila belum ada RSVP. */
export function attendanceRate(hadir: number, tidakHadir: number): number | null {
  const total = hadir + tidakHadir;
  if (total <= 0) return null;
  return Math.round((hadir / total) * 100);
}

export function activityCount(row: InvitationActivity): number {
  return row.hadir + row.tidakHadir + row.wishes;
}

/** Undangan dengan aktivitas tamu terbanyak; null bila belum ada aktivitas. */
export function mostActiveInvitation<T extends InvitationActivity>(
  rows: T[]
): T | null {
  let best: T | null = null;
  for (const row of rows) {
    if (activityCount(row) <= 0) continue;
    if (!best || activityCount(row) > activityCount(best)) best = row;
  }
  return best;
}

export type ShareGuestLike = { name: string; sentAt: string | null };
export type ShareStatusFilter = "all" | "sent" | "unsent";

export function filterShareGuests<T extends ShareGuestLike>(
  guests: T[],
  query: string,
  status: ShareStatusFilter
): T[] {
  const q = query.trim().toLowerCase();
  return guests.filter((guest) => {
    if (status === "sent" && !guest.sentAt) return false;
    if (status === "unsent" && guest.sentAt) return false;
    return q === "" || guest.name.toLowerCase().includes(q);
  });
}

/**
 * Hitung nama unik dari tempelan banyak baris (pratinjau sebelum kirim).
 * Server tetap penentu akhir: maks 500 dan dedupe terhadap daftar lama.
 */
export function countBulkNames(text: string): { unique: number; duplicates: number } {
  const seen = new Set<string>();
  let duplicates = 0;
  for (const line of text.split(/\r?\n/)) {
    const name = line.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) duplicates += 1;
    else seen.add(key);
  }
  return { unique: seen.size, duplicates };
}
