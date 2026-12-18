import { NextResponse } from "next/server";
import {
  isMissingInvitationOwnershipColumn,
  requireAccount,
  validateInvitationPayload,
} from "@/lib/server-auth";
import { isSuperAdmin } from "@/lib/account-access";

export async function POST(request: Request) {
  const auth = await requireAccount(request);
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

  // Pemilik dan entitlement selalu ditentukan server, bukan payload browser.
  const ownedValue = {
    ...validated.value,
    owner_id: auth.userId,
    entitlement_type: isSuperAdmin(auth.account) ? "internal" : "legacy",
    guest_submissions_enabled: true,
  };
  let { data, error } = await auth.supabase
    .from("invitations")
    .insert([ownedValue])
    .select();
  if (error && auth.account.legacy && isMissingInvitationOwnershipColumn(error)) {
    ({ data, error } = await auth.supabase
      .from("invitations")
      .insert([validated.value])
      .select());
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ data });
}
