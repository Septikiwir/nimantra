import { handleGuestWish } from "@/lib/guest-submissions";

export async function POST(request: Request) {
  return handleGuestWish(request);
}
