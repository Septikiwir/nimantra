import { maskWhatsapp } from "@/lib/whatsapp-claim";

export const USER_COLUMNS =
  "user_id, email, display_name, account_kind, role, status, trial_state, current_plan_code, plan_expires_at, whatsapp, business_name, service_city, signup_intent, onboarding_completed_at, trial_started_at, trial_invitation_id, source_lead_id, invited_at, storage_quota_override_bytes, created_at, updated_at";

export function userPayload(row: Record<string, unknown>) {
  return {
    userId: row.user_id,
    email: row.email,
    displayName: row.display_name,
    accountKind: row.account_kind ?? null,
    role: row.role,
    status: row.status,
    trialState: row.trial_state,
    currentPlanCode: row.current_plan_code ?? null,
    planExpiresAt: row.plan_expires_at ?? null,
    // Nomor tersamar untuk admin utama: 4 digit terakhir saja.
    whatsapp: maskWhatsapp(row.whatsapp),
    hasWhatsapp: Boolean(row.whatsapp),
    businessName: row.business_name ?? null,
    serviceCity: row.service_city ?? null,
    signupIntent: row.signup_intent ?? null,
    onboardingCompletedAt: row.onboarding_completed_at ?? null,
    trialStartedAt: row.trial_started_at ?? null,
    trialInvitationId: row.trial_invitation_id ?? null,
    sourceLeadId: row.source_lead_id ?? null,
    invitedAt: row.invited_at ?? null,
    storageQuotaOverrideBytes:
      typeof row.storage_quota_override_bytes === "number"
        ? row.storage_quota_override_bytes
        : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
