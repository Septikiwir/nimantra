"use client";

import React from "react";
import dynamic from "next/dynamic";
import type { InvitationData } from "@/components/TemplateV1";

const TemplateV1 = dynamic(() => import("@/components/TemplateV1"), { ssr: false });
const TemplateV2 = dynamic(() => import("@/components/TemplateV2"), { ssr: false });
const TemplateV3 = dynamic(() => import("@/components/TemplateV3"), { ssr: false });
const TemplateV4 = dynamic(() => import("@/components/TemplateV4"), { ssr: false });

type PreviewContent = Partial<InvitationData> & Record<string, unknown>;

/** Fill empty form fields with placeholders so templates never crash
 *  while the invitation is still being typed. */
function withDefaults(content: PreviewContent): InvitationData {
  const c = content as InvitationData;
  const person = (p: InvitationData["couple"]["bride"] | undefined, name: string) => ({
    shortName: p?.shortName || name,
    fullName: p?.fullName || name,
    label: p?.label || "",
    parents: { father: p?.parents?.father || "", mother: p?.parents?.mother || "" },
    instagram: { username: p?.instagram?.username || "", url: p?.instagram?.url || "" },
    photo: p?.photo || "",
  });
  return {
    couple: {
      bride: person(c.couple?.bride, "Mempelai Wanita"),
      groom: person(c.couple?.groom, "Mempelai Pria"),
    },
    event: {
      date: c.event?.date || new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10),
      displayDate: c.event?.displayDate || "Tanggal acara",
      day: c.event?.day || "",
      locationName: c.event?.locationName || "Lokasi acara",
      locationCity: c.event?.locationCity || "",
      mapsUrl: c.event?.mapsUrl || "",
      akad: { time: c.event?.akad?.time || "" },
      resepsi: { time: c.event?.resepsi?.time || "" },
      livestream: { time: c.event?.livestream?.time || "", url: c.event?.livestream?.url || "" },
    },
    media: {
      music: "",
      heroVideo: c.media?.heroVideo || "",
      logo: c.media?.logo || "",
      openingPhoto: c.media?.openingPhoto || "",
      galleryVideo: c.media?.galleryVideo || "",
      qrBannerPhoto: c.media?.qrBannerPhoto || "",
      quote: c.media?.quote || { text: "", ref: "", background: "" },
      greetingText: c.media?.greetingText || "",
      introText: c.media?.introText || "",
      ogImage: c.media?.ogImage || "",
      story: c.media?.story || [],
      gallery: c.media?.gallery || [],
    },
    payment: (c.payment || []).map((p, i) => ({ ...p, id: p.id || String(i) })),
  };
}

export default function InvitationPreview({
  template,
  slug,
  content,
}: {
  template: string;
  slug: string;
  content: PreviewContent;
}) {
  const data = withDefaults(content);
  const previewSlug = slug || "preview";
  // Below 1280px the preview is not beside the form; it opens as a
  // drawer from a floating "Pratinjau" button so it never blocks typing.
  const [narrowOpen, setNarrowOpen] = React.useState(false);
  return (
    <>
    <button
      type="button"
      className="admin-preview-toggle"
      onClick={() => setNarrowOpen(true)}
      aria-haspopup="dialog"
      aria-expanded={narrowOpen}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
      Pratinjau
    </button>
    {narrowOpen && <div className="admin-preview-backdrop" onClick={() => setNarrowOpen(false)} />}
    <aside className={`admin-preview${narrowOpen ? " admin-preview-open" : ""}`} aria-label="Pratinjau undangan">
      <div className="admin-preview-head">
        <strong>Pratinjau Langsung</strong>
        <span>Template {template.toUpperCase()} · berubah saat form diisi</span>
        <button type="button" className="admin-preview-close" onClick={() => setNarrowOpen(false)} aria-label="Tutup pratinjau">×</button>
      </div>
      <div className="admin-preview-phone">
        <div className="admin-preview-screen">
          {template === "v2" ? (
            <TemplateV2 data={data} slug={previewSlug} />
          ) : template === "v3" ? (
            <TemplateV3 data={data} slug={previewSlug} />
          ) : template === "v4" ? (
            <TemplateV4 data={data} slug={previewSlug} />
          ) : (
            <TemplateV1 data={data} slug={previewSlug} />
          )}
        </div>
      </div>
    </aside>
    </>
  );
}
