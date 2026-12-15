import { NextResponse } from "next/server";
import {
  requireAuthenticatedAdmin,
  validateInvitationPayload,
} from "@/lib/server-auth";

async function resolveId(context: { params: Promise<{ id?: string }> }) {
  const params = await context.params;
  const id = params?.id;
  if (!id || id === "undefined" || id === "null") return null;
  return id;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id?: string }> }
) {
  const auth = await requireAuthenticatedAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const id = await resolveId(context);
  if (!id) {
    return NextResponse.json({ error: "Invalid or missing ID" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const validated = validateInvitationPayload(body, { partial: true });
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from("invitations")
    .update(validated.value)
    .eq("id", id)
    .select();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ data });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id?: string }> }
) {
  const auth = await requireAuthenticatedAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const id = await resolveId(context);
  if (!id) {
    return NextResponse.json({ error: "Invalid or missing ID" }, { status: 400 });
  }

  const { error } = await auth.supabase
    .from("invitations")
    .delete()
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ success: true });
}
