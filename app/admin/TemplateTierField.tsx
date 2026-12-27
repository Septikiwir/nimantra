"use client";

import React from "react";
import {
  TEMPLATE_TIER_LABEL,
  getTemplateMeta,
  photoRequirementLabel,
  templateLabel,
  templateTier,
  templatesByCategory,
} from "@/lib/templates";
import {
  canChangeTemplate,
  templateAccess,
  PLAN_LABEL,
  type PlanKey,
} from "@/lib/entitlements";

/**
 * Pilihan template dengan tier + kunci paket. Template terkunci
 * tetap terlihat (dengan alasan upgrade) tetapi tidak bisa dipilih;
 * server menegakkan aturan yang sama. Template yang sedang dipakai
 * undangan lama selalu bisa dipertahankan (grandfather).
 */
export default function TemplateTierField({
  plan,
  value,
  onChange,
  currentTemplate,
}: {
  /** null = info akun belum termuat; server tetap penentu akhir. */
  plan: PlanKey | null;
  value: string;
  onChange: (templateId: string) => void;
  currentTemplate?: string | null;
}) {
  const meta = getTemplateMeta(value);
  const access = plan
    ? canChangeTemplate(plan, currentTemplate, value)
    : null;
  const grandfathered =
    Boolean(plan && currentTemplate && currentTemplate === value) &&
    plan !== null &&
    !templateAccess(plan, value).allowed;

  return (
    <div className="admin-form-group">
      <label className="admin-label" htmlFor="template-tier-select">
        Template
        {meta ? ` · ${TEMPLATE_TIER_LABEL[templateTier(value)]}` : ""}
      </label>
      <select
        id="template-tier-select"
        className="admin-input"
        value={value || "v1"}
        onChange={(e) => onChange(e.target.value)}
      >
        {templatesByCategory().map((group) => (
          <optgroup key={group.category} label={group.category}>
            {group.templates.map((t) => {
              const tier = templateTier(t.id);
              const locked = plan
                ? !canChangeTemplate(plan, currentTemplate, t.id).allowed
                : false;
              return (
                <option key={t.id} value={t.id} disabled={locked}>
                  {templateLabel(t.id)} — {TEMPLATE_TIER_LABEL[tier]} —{" "}
                  {photoRequirementLabel(t.photoRequirement)}
                  {locked ? " (terkunci, upgrade untuk membuka)" : ""}
                </option>
              );
            })}
          </optgroup>
        ))}
      </select>
      {meta && (
        <span className="admin-helper">
          {meta.character} {photoRequirementLabel(meta.photoRequirement)}.
          {!meta.capabilities.heroVideo && " Video hero tidak ditampilkan di template ini."}
          {!meta.capabilities.gallery && " Galeri foto tidak ditampilkan di template ini."}
          {!meta.capabilities.couplePhotos && " Foto mempelai tidak ditampilkan di template ini."}
        </span>
      )}
      {plan && (
        <span className="admin-helper" role="note">
          {grandfathered
            ? `Template ${TEMPLATE_TIER_LABEL[templateTier(value)]} ini dipertahankan dari undangan lama (grandfather) walau di atas hak ${PLAN_LABEL[plan]}. Mengganti ke template terkunci lain tidak bisa; upgrade untuk membuka semuanya.`
            : access && !access.allowed
              ? access.message
              : `${PLAN_LABEL[plan]}: tema Tanpa Foto${plan === "trial" || plan === "sederhana" ? " terbuka; tema Favorit mulai paket Favorit/vendor Starter, tema Premium mulai paket Premium/vendor Silver." : " dan Favorit terbuka" + (["premium", "silver", "gold", "internal", "legacy"].includes(plan) ? ", termasuk tema Premium." : "; tema Premium mulai paket Premium/vendor Silver.")}`}
        </span>
      )}
    </div>
  );
}
