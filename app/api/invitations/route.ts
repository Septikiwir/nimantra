import { NextResponse } from "next/server";
import {
  requireAuthenticatedAdmin,
  validateInvitationPayload,
} from "@/lib/server-auth";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const validated = validateInvitationPayload(body, { partial: false });
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from("invitations")
    .insert([validated.value])
    .select();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ data });
}
