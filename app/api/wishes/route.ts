import {
  handleGuestWish,
  handleGuestWishesRead,
} from "@/lib/guest-submissions";

export async function POST(request: Request) {
  return handleGuestWish(request);
}

/** Ucapan + hitungan RSVP per slug, dibaca server (bukan anon key). */
export async function GET(request: Request) {
  return handleGuestWishesRead(request);
}
