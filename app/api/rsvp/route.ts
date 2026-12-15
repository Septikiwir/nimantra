import { handleGuestRsvp } from "@/lib/guest-submissions";

export async function POST(request: Request) {
  return handleGuestRsvp(request);
}
