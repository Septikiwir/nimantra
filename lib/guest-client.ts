/**
 * Browser helpers for guest RSVP/wishes. Submissions go through the server
 * routes (validation + rate limit + service-role insert) instead of direct
 * anon inserts into Supabase. Return shape mirrors the old supabase-js
 * `{ error }` so template handlers keep their existing toast logic.
 */

import type { FormEvent } from "react";

type GuestResult = { error: { message: string } | null };

function honeypotValue(event?: FormEvent): string {
  const form = event?.currentTarget;
  if (form instanceof HTMLFormElement) {
    const field = form.elements.namedItem("website");
    if (field instanceof HTMLInputElement) return field.value;
  }
  return "";
}

async function postGuest(
  path: string,
  payload: Record<string, unknown>,
  event?: FormEvent
): Promise<GuestResult> {
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, website: honeypotValue(event) }),
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      return { error: { message: data?.error || `Request failed (${response.status})` } };
    }
    return { error: null };
  } catch {
    return { error: { message: "Network error" } };
  }
}

export function submitGuestRsvp(
  payload: { name: string; attendance: string; slug: string },
  event?: FormEvent
): Promise<GuestResult> {
  return postGuest("/api/rsvp", payload, event);
}

export function submitGuestWish(
  payload: { name: string; message: string; slug: string },
  event?: FormEvent
): Promise<GuestResult> {
  return postGuest("/api/wishes", payload, event);
}

export type GuestWish = {
  id: string;
  name: string;
  message: string;
  created_at: string;
};

/** Baca ucapan + hitungan RSVP lewat route server per slug. */
export async function fetchGuestWishes(
  slug: string,
  options: { fresh?: boolean } = {}
): Promise<{
  wishes: GuestWish[];
  stats: { hadir: number; tidakHadir: number };
  rsvpAttendance: { name: string; attendance: string }[];
}> {
  try {
    // Respons boleh di-cache CDN 30 detik per slug; setelah tamu
    // mengirim ucapan/RSVP, fresh melewati cache agar kirimannya
    // langsung terlihat.
    const response = await fetch(
      `/api/wishes?slug=${encodeURIComponent(slug)}${options.fresh ? `&fresh=${Date.now()}` : ""}`,
      options.fresh ? { cache: "no-store" } : undefined
    );
    if (!response.ok) return { wishes: [], stats: { hadir: 0, tidakHadir: 0 }, rsvpAttendance: [] };
    const data = (await response.json()) as {
      wishes?: GuestWish[];
      stats?: { hadir?: number; tidakHadir?: number };
      rsvpAttendance?: { name: string; attendance: string }[];
    };
    return {
      wishes: Array.isArray(data.wishes) ? data.wishes : [],
      stats: {
        hadir: data.stats?.hadir ?? 0,
        tidakHadir: data.stats?.tidakHadir ?? 0,
      },
      rsvpAttendance: Array.isArray(data.rsvpAttendance)
        ? data.rsvpAttendance
        : [],
    };
  } catch {
    return { wishes: [], stats: { hadir: 0, tidakHadir: 0 }, rsvpAttendance: [] };
  }
}
