"use client";

import React from "react";

export function FormSection({
  id, title, summary, missing = 0, open, onToggle, children,
}: {
  id: string; title: string; summary: string; missing?: number;
  open: boolean; onToggle: (id: string) => void; children: React.ReactNode;
}) {
  return (
    <section className="admin-card admin-form-section admin-accordion" id={`form-${id}`}>
      <button
        type="button"
        className="admin-accordion-head"
        aria-expanded={open}
        aria-controls={`form-${id}-body`}
        onClick={() => onToggle(id)}
      >
        <span className="admin-accordion-title">{title}</span>
        <span className="admin-accordion-summary">{summary}</span>
        {missing > 0 && (
          <span className="admin-accordion-missing" role="status">
            {missing} wajib belum terisi
          </span>
        )}
        <span className="admin-accordion-chevron" aria-hidden="true">{open ? "▾" : "▸"}</span>
      </button>
      <div id={`form-${id}-body`} className="admin-accordion-body" hidden={!open}>
        {children}
      </div>
    </section>
  );
}

export function AdvancedFields({ children }: { children: React.ReactNode }) {
  return (
    <details className="admin-advanced">
      <summary>Pengaturan lanjutan</summary>
      <div className="admin-advanced-body">{children}</div>
    </details>
  );
}

export function RequiredMark() {
  return <span className="admin-required" aria-hidden="true"> *</span>;
}
