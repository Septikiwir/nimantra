"use client";

import React from "react";
import "@/lib/template-fonts";
import dynamic from "next/dynamic";
import type { InvitationData } from "@/lib/invitation-data";
import { isReligionKey } from "@/lib/religious-presets";
import { TEMPLATE_TIER_LABEL, templateLabel, templateTier } from "@/lib/templates";
import { useDialog } from "@/lib/use-dialog";

const TemplateV1 = dynamic(() => import("@/components/TemplateV1"), { ssr: false });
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
const TemplateLengkungKrem = dynamic(() => import("@/components/templates/SinematikTemplates").then((m) => m.TemplateLengkungKrem), { ssr: false });
const TemplateKelabuBokeh = dynamic(() => import("@/components/templates/SinematikTemplates").then((m) => m.TemplateKelabuBokeh), { ssr: false });
const TemplateAtelierZaitun = dynamic(() => import("@/components/templates/SinematikTemplates").then((m) => m.TemplateAtelierZaitun), { ssr: false });
const TemplateGaleriMonokrom = dynamic(() => import("@/components/templates/SinematikTemplates").then((m) => m.TemplateGaleriMonokrom), { ssr: false });
const TemplatePanggungNoir = dynamic(() => import("@/components/templates/SinematikTemplates").then((m) => m.TemplatePanggungNoir), { ssr: false });

type PreviewContent = Partial<InvitationData> & Record<string, unknown>;

/** Labelled inline placeholder so empty photo fields never render
 *  broken images — or a photo of real people — in any template while
 *  the invitation is still being typed. The label names the field the
 *  operator still has to fill ("Preview", "Gallery 1", …).
 *  Quotes and parentheses are percent-encoded on top of
 *  encodeURIComponent: templates V1–V4 drop the value into an unquoted
 *  CSS url(), where a raw quote makes the whole declaration invalid
 *  and the template's built-in background photo shows through. */
const placeholderPhoto = (label: string, sublabel: string, from: string, to: string) =>
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000">` +
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>` +
      `<rect width="800" height="1000" fill="url(#g)"/>` +
      `<rect x="36" y="36" width="728" height="928" rx="24" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="3" stroke-dasharray="14 12"/>` +
      // Label sits in the upper third: cover names and buttons overlay
      // the lower half, and landscape crops keep this band visible.
      `<circle cx="400" cy="205" r="72" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="5"/>` +
      `<circle cx="374" cy="180" r="13" fill="rgba(255,255,255,0.85)"/>` +
      `<path d="M346 246 L394 198 L424 228 L444 208 L470 246 Z" fill="rgba(255,255,255,0.85)"/>` +
      `<text x="400" y="375" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="68" font-weight="700" letter-spacing="2" fill="rgba(255,255,255,0.96)">${label}</text>` +
      (sublabel
        ? `<text x="400" y="433" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="30" fill="rgba(255,255,255,0.82)">${sublabel}</text>`
        : "") +
      `</svg>`
  ).replace(/['()]/g, (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`);

const PHOTO_PREVIEW = placeholderPhoto("Preview", "", "#0148d2", "#568efd");
const PHOTO_BRIDE = placeholderPhoto("Foto Wanita", "", "#9d5c6b", "#d9a0ac");
const PHOTO_GROOM = placeholderPhoto("Foto Pria", "", "#2f4b63", "#7fa6b8");
const PHOTO_QUOTE = placeholderPhoto("Preview", "", "#5b6b7a", "#9db2c4");
const galleryPhoto = (index: number) =>
  placeholderPhoto(`Gallery ${index + 1}`, "", "#6b7a5b", "#b3c49a");
const storyPhoto = (index: number) =>
  placeholderPhoto(`Kisah ${index + 1}`, "", "#7a6a8a", "#b8a6cc");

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
  const noPhoto = c.media?.photoMode === "no-photo";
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
      father: p?.parents?.father || "Nama Ayah",
      mother: p?.parents?.mother || "Nama Ibu",
    },
    instagram: { username: p?.instagram?.username || "", url: p?.instagram?.url || "" },
    photo: noPhoto ? "" : p?.photo || photo,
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

  const gallery = noPhoto
    ? []
    : c.media?.gallery && c.media.gallery.length > 0
      ? c.media.gallery.map((g, i) => ({ ...g, src: g.src || galleryPhoto(i) }))
      : [
          { src: galleryPhoto(0), isLandscape: false },
          { src: galleryPhoto(1), isLandscape: true },
          { src: galleryPhoto(2), isLandscape: false },
          { src: galleryPhoto(3), isLandscape: false },
        ];
  const story = noPhoto
    ? (c.media?.story || []).map((s, i) => ({ ...s, src: "", subtitle: s.subtitle || `Kisah ${i + 1}` }))
    : c.media?.story && c.media.story.length > 0
      ? c.media.story.map((s, i) => ({ ...s, src: s.src || storyPhoto(i), subtitle: s.subtitle || `Kisah ${i + 1}` }))
      : [
          { src: storyPhoto(0), subtitle: "Kisah 1" },
          { src: storyPhoto(1), subtitle: "Kisah 2" },
        ];
  const payment =
    c.payment && c.payment.length > 0
      ? c.payment.map((p, i) => ({
          ...p,
          id: p.id || String(i),
          bank: p.bank || "Nama Bank",
          holderName: p.holderName || "Nama Penerima",
          accountNumber: p.accountNumber || "Nomor Rekening",
        }))
      : [
          {
            id: "preview-payment",
            bank: "Nama Bank",
            holderName: "Nama Penerima",
            accountNumber: "Nomor Rekening",
            isQris: false,
            isAddress: false,
            address: "",
            images: {},
          },
        ];

  return {
    couple: {
      bride: person(c.couple?.bride, "Wanita", "Nama Lengkap Wanita", "Putri dari", PHOTO_BRIDE),
      groom: person(c.couple?.groom, "Pria", "Nama Lengkap Pria", "Putra dari", PHOTO_GROOM),
    },
    event: {
      date,
      // Until a real date is typed, label the slot instead of
      // inventing a date; the countdown still needs a future date.
      displayDate: c.event?.displayDate || (stored || displayIso ? derived.displayDate : "Tanggal"),
      day: c.event?.day || (stored || displayIso ? derived.day : "Hari"),
      coverEyebrow: c.event?.coverEyebrow || undefined,
      locationName: c.event?.locationName || "Lokasi",
      locationCity: c.event?.locationCity || "Kota",
      mapsUrl: c.event?.mapsUrl || "",
      akad: {
        title: c.event?.akad?.title || undefined,
        time: c.event?.akad?.time || "Waktu Acara 1",
      },
      resepsi: {
        title: c.event?.resepsi?.title || undefined,
        time: c.event?.resepsi?.time || "Waktu Acara 2",
      },
      livestream: { time: c.event?.livestream?.time || "", url: c.event?.livestream?.url || "" },
    },
    media: {
      music: "",
      heroVideo: noPhoto ? "" : c.media?.heroVideo || "",
      logo: c.media?.logo || "",
      logoMode: c.media?.logoMode,
      photoMode: noPhoto ? "no-photo" : "with-photo",
      openingPhoto: noPhoto ? "" : c.media?.openingPhoto || PHOTO_PREVIEW,
      galleryVideo: noPhoto ? "" : c.media?.galleryVideo || "",
      qrBannerPhoto: c.media?.qrBannerPhoto || "",
      religion: isReligionKey(c.media?.religion) ? c.media.religion : undefined,
      quote: {
        text: c.media?.quote?.text || (c.media?.religion ? "" : "Kutipan"),
        ref: c.media?.quote?.ref || (c.media?.religion ? "" : "Sumber Kutipan"),
        background: noPhoto ? "" : c.media?.quote?.background || PHOTO_QUOTE,
      },
      greetingText: c.media?.greetingText || (c.media?.religion ? "" : "Salam Pembuka"),
      introText: c.media?.introText || (c.media?.religion ? "" : "Teks Pembuka"),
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
  // Video, logo, and QR banner have no labelled placeholder slot inside
  // the templates (an empty hero video falls back to the opening-photo
  // placeholder, an empty gallery video renders nothing), so name the
  // still-empty assets in the preview head instead. Preview-only: this
  // reads the form values and is never written back or saved.
  const media = (content as InvitationData).media;
  const missingAssets = [
    !media?.heroVideo && "Video Hero belum diisi",
    !media?.galleryVideo && "Video Galeri belum diisi",
    !media?.logo && "Logo belum diisi",
    !media?.qrBannerPhoto && "Banner QR belum diisi",
  ].filter(Boolean) as string[];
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

  const previewAsideRef = React.useRef<HTMLElement | null>(null);
  useDialog(previewAsideRef, narrowOpen || fullscreen, () => {
    setFullscreen(false);
    setNarrowOpen(false);
  });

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
    <aside ref={previewAsideRef} tabIndex={-1} className={`admin-preview${narrowOpen ? " admin-preview-open" : ""}${fullscreen ? " admin-preview-fullscreen" : ""}`} aria-label="Pratinjau undangan" role={narrowOpen || fullscreen ? "dialog" : undefined} aria-modal={narrowOpen || fullscreen || undefined}>
      <div className="admin-preview-head">
        <strong>Pratinjau Langsung</strong>
        <span>{`${templateLabel(template)} · Tier ${TEMPLATE_TIER_LABEL[templateTier(template)]} · berubah saat form diisi`}</span>
        {missingAssets.length > 0 && (
          <ul className="admin-preview-missing" aria-label="Aset belum diisi">
            {missingAssets.map((label) => (
              <li key={label}>{label}</li>
            ))}
          </ul>
        )}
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
          ) : shownTemplate === "lengkung-krem" ? (
            <TemplateLengkungKrem data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "kelabu-bokeh" ? (
            <TemplateKelabuBokeh data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "atelier-zaitun" ? (
            <TemplateAtelierZaitun data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "galeri-monokrom" ? (
            <TemplateGaleriMonokrom data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "panggung-noir" ? (
            <TemplatePanggungNoir data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "editorial-gading" ? (
            <TemplateEditorialGading data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
          ) : shownTemplate === "monogram-sakinah" ? (
            <TemplateMonogramSakinah data={data} slug={previewSlug} preview previewOpened={opened} onPreviewOpenedChange={handleOpenedChange} />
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
