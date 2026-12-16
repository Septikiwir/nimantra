"use client";

import React from "react";
import dynamic from "next/dynamic";
import type { InvitationData } from "@/lib/invitation-data";
import { templateLabel } from "@/lib/templates";

const TemplateV1 = dynamic(() => import("@/components/TemplateV1"), { ssr: false });
const TemplateV2 = dynamic(() => import("@/components/TemplateV2"), { ssr: false });
const TemplateV3 = dynamic(() => import("@/components/TemplateV3"), { ssr: false });
const TemplateV4 = dynamic(() => import("@/components/TemplateV4"), { ssr: false });
const TemplateEditorialGading = dynamic(() => import("@/components/TemplateEditorialGading"), { ssr: false });
const TemplateMonogramSakinah = dynamic(() => import("@/components/TemplateMonogramSakinah"), { ssr: false });
const TemplateSoganKeraton = dynamic(() => import("@/components/templates/AdatTemplates").then((m) => m.TemplateSoganKeraton), { ssr: false });
const TemplatePrianganTeduh = dynamic(() => import("@/components/templates/AdatTemplates").then((m) => m.TemplatePrianganTeduh), { ssr: false });
const TemplateSongketMinang = dynamic(() => import("@/components/templates/AdatTemplates").then((m) => m.TemplateSongketMinang), { ssr: false });
const TemplateKambojaBali = dynamic(() => import("@/components/templates/AdatTemplates").then((m) => m.TemplateKambojaBali), { ssr: false });
const TemplateUlosDanau = dynamic(() => import("@/components/templates/AdatTemplates").then((m) => m.TemplateUlosDanau), { ssr: false });
const TemplatePucukMelayu = dynamic(() => import("@/components/templates/AdatTemplates").then((m) => m.TemplatePucukMelayu), { ssr: false });
const TemplateMihrabZamrud = dynamic(() => import("@/components/templates/BatchTemplates").then((m) => m.TemplateMihrabZamrud), { ssr: false });
const TemplateHongEmas = dynamic(() => import("@/components/templates/BatchTemplates").then((m) => m.TemplateHongEmas), { ssr: false });
const TemplateSuratSepia = dynamic(() => import("@/components/templates/BatchTemplates").then((m) => m.TemplateSuratSepia), { ssr: false });
const TemplateKapelPutih = dynamic(() => import("@/components/templates/BatchTemplates").then((m) => m.TemplateKapelPutih), { ssr: false });
const TemplateAnginSamudra = dynamic(() => import("@/components/templates/BatchTemplates").then((m) => m.TemplateAnginSamudra), { ssr: false });
const TemplateIlustrasiBerdua = dynamic(() => import("@/components/templates/BatchTemplates").then((m) => m.TemplateIlustrasiBerdua), { ssr: false });
const TemplateTamanSage = dynamic(() => import("@/components/templates/FinalTemplates").then((m) => m.TemplateTamanSage), { ssr: false });
const TemplateNoirSinematik = dynamic(() => import("@/components/templates/FinalTemplates").then((m) => m.TemplateNoirSinematik), { ssr: false });
const TemplateBeludruBurgundy = dynamic(() => import("@/components/templates/FinalTemplates").then((m) => m.TemplateBeludruBurgundy), { ssr: false });
const TemplatePastelSeoul = dynamic(() => import("@/components/templates/FinalTemplates").then((m) => m.TemplatePastelSeoul), { ssr: false });
const TemplateTamanKaca = dynamic(() => import("@/components/templates/FinalTemplates").then((m) => m.TemplateTamanKaca), { ssr: false });
const TemplateTerakotaRustic = dynamic(() => import("@/components/templates/FinalTemplates").then((m) => m.TemplateTerakotaRustic), { ssr: false });

type PreviewContent = Partial<InvitationData> & Record<string, unknown>;

/** Elegant inline placeholder so empty photo fields never render broken
 *  images in any template while the invitation is still being typed. */
const placeholderPhoto = (label: string, from: string, to: string) =>
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000">` +
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>` +
      `<rect width="800" height="1000" fill="url(#g)"/>` +
      `<circle cx="400" cy="420" r="130" fill="rgba(255,255,255,0.35)"/>` +
      `<text x="400" y="650" text-anchor="middle" font-family="Georgia,serif" font-size="44" fill="rgba(255,255,255,0.92)">${label}</text>` +
      `</svg>`
  );

const PHOTO_BRIDE = placeholderPhoto("Mempelai Wanita", "#b76e79", "#e8b4b8");
const PHOTO_GROOM = placeholderPhoto("Mempelai Pria", "#35586c", "#7fa6b8");
const PHOTO_COUPLE = placeholderPhoto("Foto Pasangan", "#5b7a5e", "#a8c3a0");
const PHOTO_GALLERY = placeholderPhoto("Galeri", "#8a7a5b", "#cbb98a");

function formatIndonesianDate(iso: string): { displayDate: string; day: string } {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return { displayDate: "", day: "" };
  const day = d.toLocaleDateString("id-ID", { weekday: "long" });
  const rest = d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  return { displayDate: `${day}, ${rest}`, day };
}

/** Fill empty form fields with placeholders so templates never crash
 *  while the invitation is still being typed. Preview-only: these
 *  defaults are never written back to the form or the database. */
function withDefaults(content: PreviewContent): InvitationData {
  const c = content as InvitationData;
  const person = (
    p: InvitationData["couple"]["bride"] | undefined,
    shortName: string,
    fullName: string,
    label: string,
    photo: string
  ) => ({
    shortName: p?.shortName || shortName,
    fullName: p?.fullName || fullName,
    label: p?.label || label,
    parents: {
      father: p?.parents?.father || "Bapak Contoh",
      mother: p?.parents?.mother || "Ibu Contoh",
    },
    instagram: { username: p?.instagram?.username || "", url: p?.instagram?.url || "" },
    photo: p?.photo || photo,
  });

  const fallbackDate = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10);
  // Countdown must follow the form event date. Older invitations can
  // have a stale stored date while displayDate already shows the real
  // future date; in preview only, prefer a parseable future displayDate.
  const months: Record<string, number> = { januari:0,februari:1,maret:2,april:3,mei:4,juni:5,juli:6,agustus:7,september:8,oktober:9,november:10,desember:11 };
  const m = (c.event?.displayDate || "").toLowerCase().match(/(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\s+(\d{4})/);
  const displayIso = m ? `${m[3]}-${String(months[m[2]] + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}` : "";
  const stored = c.event?.date || "";
  const date = stored && new Date(`${stored}T00:00:00`).getTime() > Date.now() ? stored : displayIso || stored || fallbackDate;
  const derived = formatIndonesianDate(date);

  const gallery =
    c.media?.gallery && c.media.gallery.length > 0
      ? c.media.gallery.map((g) => ({ ...g, src: g.src || PHOTO_GALLERY }))
      : [
          { src: PHOTO_COUPLE, isLandscape: false },
          { src: PHOTO_GALLERY, isLandscape: true },
          { src: PHOTO_BRIDE, isLandscape: false },
          { src: PHOTO_GROOM, isLandscape: false },
        ];
  const story =
    c.media?.story && c.media.story.length > 0
      ? c.media.story.map((s) => ({ ...s, src: s.src || PHOTO_COUPLE, subtitle: s.subtitle || "Kisah kami dimulai." }))
      : [
          { src: PHOTO_COUPLE, subtitle: "Pertemuan pertama kami." },
          { src: PHOTO_GALLERY, subtitle: "Hari lamaran yang membahagiakan." },
        ];
  const payment =
    c.payment && c.payment.length > 0
      ? c.payment.map((p, i) => ({
          ...p,
          id: p.id || String(i),
          bank: p.bank || "Bank Contoh",
          holderName: p.holderName || "Nama Penerima",
          accountNumber: p.accountNumber || "1234567890",
        }))
      : [
          {
            id: "preview-payment",
            bank: "Bank Contoh",
            holderName: "Nama Penerima",
            accountNumber: "1234567890",
            isQris: false,
            isAddress: false,
            address: "",
            images: {},
          },
        ];

  return {
    dressCode: c.dressCode,
    couple: {
      bride: person(c.couple?.bride, "Alya", "Alya Contoh, S.Pd.", "Putri dari", PHOTO_BRIDE),
      groom: person(c.couple?.groom, "Raka", "Raka Contoh, S.T.", "Putra dari", PHOTO_GROOM),
    },
    event: {
      date,
      displayDate: c.event?.displayDate || derived.displayDate,
      day: c.event?.day || derived.day,
      locationName: c.event?.locationName || "Gedung Contoh",
      locationCity: c.event?.locationCity || "Kota Contoh",
      mapsUrl: c.event?.mapsUrl || "",
      akad: { time: c.event?.akad?.time || "08.00 WIB - Selesai" },
      resepsi: { time: c.event?.resepsi?.time || "11.00 - 13.00 WIB" },
      livestream: { time: c.event?.livestream?.time || "", url: c.event?.livestream?.url || "" },
    },
    media: {
      music: "",
      heroVideo: c.media?.heroVideo || "",
      logo: c.media?.logo || "",
      openingPhoto: c.media?.openingPhoto || PHOTO_COUPLE,
      galleryVideo: c.media?.galleryVideo || "",
      qrBannerPhoto: c.media?.qrBannerPhoto || "",
      quote: {
        text:
          c.media?.quote?.text ||
          "Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya.",
        ref: c.media?.quote?.ref || "QS. Ar-Rum: 21",
        background: c.media?.quote?.background || PHOTO_GALLERY,
      },
      greetingText: c.media?.greetingText || "Assalamu'alaikum Warahmatullahi Wabarakatuh",
      introText:
        c.media?.introText ||
        "Dengan memohon rahmat dan ridha Allah SWT, kami bermaksud menyelenggarakan pernikahan putra-putri kami.",
      ogImage: c.media?.ogImage || "",
      story,
      gallery,
    },
    payment,
  };
}

export default function InvitationPreview({
  template,
  slug,
  content,
  uploading = false,
}: {
  template: string;
  slug: string;
  content: PreviewContent;
  uploading?: boolean;
}) {
  const data = withDefaults(content);
  // Never hand the real slug to a template in preview: guest data must
  // not be fetched or submitted from the admin form.
  void slug;
  const previewSlug = "pratinjau";
  // Below 1280px the preview is not beside the form; it opens as a
  // drawer from a floating "Pratinjau" button so it never blocks typing.
  const [narrowOpen, setNarrowOpen] = React.useState(false);
  const [fullscreen, setFullscreen] = React.useState(false);
  // Preview always starts on the opening/cover page, like a guest.
  // The operator clicks "Buka Undangan" inside the frame to see the
  // contents and can return to the cover from the preview controls.
  const [opened, setOpened] = React.useState(false);
  const justOpenedRef = React.useRef(false);
  const handleOpenedChange = (next: boolean) => {
    // Opening from the cover lands at the top of the invitation,
    // not wherever the form section highlight would jump to.
    justOpenedRef.current = next;
    setOpened(next);
  };
  const screenRef = React.useRef<HTMLDivElement>(null);
  const shownTemplate = template;

  React.useEffect(() => { setOpened(false); }, [template]);

  React.useEffect(() => {
    if (!fullscreen && !narrowOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setFullscreen(false); setNarrowOpen(false); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen, narrowOpen]);

  // The preview contents must never move on their own: scrolling the
  // form/page or switching form sections does not scroll inside the
  // phone frame. Contents scroll only when the operator deliberately
  // scrolls inside the frame. The only programmatic moves are the
  // operator's own cover actions: opening lands at the top, and
  // returning to the cover shows the opening page again.
  React.useEffect(() => {
    const screen = screenRef.current;
    if (!screen) return;
    if (!opened || justOpenedRef.current) {
      justOpenedRef.current = false;
      screen.scrollTo({ top: 0 });
    }
  }, [shownTemplate, narrowOpen, fullscreen, opened]);
  return (
    <>
    <button
      type="button"
      className="admin-preview-toggle"
      onClick={() => { setOpened(false); setNarrowOpen(true); }}
      aria-haspopup="dialog"
      aria-expanded={narrowOpen}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
      Pratinjau
    </button>
    {narrowOpen && <div className="admin-preview-backdrop" onClick={() => setNarrowOpen(false)} />}
    <aside className={`admin-preview${narrowOpen ? " admin-preview-open" : ""}${fullscreen ? " admin-preview-fullscreen" : ""}`} aria-label="Pratinjau undangan">
      <div className="admin-preview-head">
        <strong>Pratinjau Langsung</strong>
        <span>{`${templateLabel(template)} · berubah saat form diisi`}</span>
        <div className="admin-preview-controls">
          {opened && (
            <button type="button" className="admin-preview-full-btn" onClick={() => setOpened(false)}>
              Kembali ke Sampul
            </button>
          )}
          <button type="button" className="admin-preview-full-btn" onClick={() => setFullscreen((f) => !f)} aria-pressed={fullscreen}>
            {fullscreen ? "Keluar Layar Penuh" : "Layar Penuh"}
          </button>
        </div>
        <button type="button" className="admin-preview-close" onClick={() => { setFullscreen(false); setNarrowOpen(false); }} aria-label="Tutup pratinjau">×</button>
      </div>
      <div className="admin-preview-phone">
        <div className="admin-preview-screen" ref={screenRef} data-opened={opened ? "true" : "false"}>
          {shownTemplate === "sogan-keraton" ? (
            <TemplateSoganKeraton data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "priangan-teduh" ? (
            <TemplatePrianganTeduh data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "songket-minang" ? (
            <TemplateSongketMinang data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "kamboja-bali" ? (
            <TemplateKambojaBali data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "ulos-danau" ? (
            <TemplateUlosDanau data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "pucuk-melayu" ? (
            <TemplatePucukMelayu data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "mihrab-zamrud" ? (
            <TemplateMihrabZamrud data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "hong-emas" ? (
            <TemplateHongEmas data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "surat-sepia" ? (
            <TemplateSuratSepia data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "kapel-putih" ? (
            <TemplateKapelPutih data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "angin-samudra" ? (
            <TemplateAnginSamudra data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "ilustrasi-berdua" ? (
            <TemplateIlustrasiBerdua data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "taman-sage" ? (
            <TemplateTamanSage data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "noir-sinematik" ? (
            <TemplateNoirSinematik data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "beludru-burgundy" ? (
            <TemplateBeludruBurgundy data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "pastel-seoul" ? (
            <TemplatePastelSeoul data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "taman-kaca" ? (
            <TemplateTamanKaca data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "terakota-rustic" ? (
            <TemplateTerakotaRustic data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "editorial-gading" ? (
            <TemplateEditorialGading data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "monogram-sakinah" ? (
            <TemplateMonogramSakinah data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "v2" ? (
            <TemplateV2 data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "v3" ? (
            <TemplateV3 data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "v4" ? (
            <TemplateV4 data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : (
            <TemplateV1 data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          )}
        </div>
        {uploading && (
          <div className="admin-preview-uploading" role="status">
            <span className="admin-preview-spinner" aria-hidden="true" />
            Mengunggah media…
          </div>
        )}
      </div>
    </aside>
    </>
  );
}
