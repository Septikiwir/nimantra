"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useDialog, motionSafeScrollBehavior } from "@/lib/use-dialog";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { useDashboardBase } from "@/lib/use-dashboard-base";
import { authHeaders } from "@/lib/client-auth";
import { prepareUploadFile } from "@/lib/client-media";
import { removeGalleryBySrc } from "@/lib/media-references";
import { FormSection, AdvancedFields, RequiredMark } from "../../FormAccordion";
import InvitationPreview from "../../InvitationPreview";
import { templateLabel } from "@/lib/templates";
import { isReligionKey, type ReligionKey } from "@/lib/religious-presets";
import { ReligiousPresetPanel } from "../../ReligiousPresetPanel";
import { LogoModePanel, type LogoMode } from "../../LogoModePanel";
import { PhotoModePanel, type PhotoMode } from "../../PhotoModePanel";
import { resolvePhotoMode } from "@/lib/photo-mode";
import { resolveLogoMode } from "@/lib/monogram";
import { normalizeIsoDateInput } from "@/lib/guest-portal";
import TemplateTierField from "../../TemplateTierField";
import {
  MemberLimitBar,
  nowWibTime,
  todayWib,
  useMemberFormNotify,
} from "../../MemberFormChrome";
import { brandingRight, planKeyForInvitation, type PlanKey } from "@/lib/entitlements";
import { adminFetch } from "@/lib/admin-client";
import { PERSONAL_PACKAGES, TRIAL, isPersonalPackageCode } from "@/lib/plans";
import { SITE_HOST } from "@/lib/site-url";

type PaymentCard = {
  bank: string;
  holderName: string;
  accountNumber: string;
  isQris: boolean;
  isAddress: boolean;
  address: string;
  images: { logo: string; logoLeft: string; qrisImage: string; chipImage: string };
};

type PersonContent = {
  shortName?: string; fullName?: string; label?: string; photo?: string;
  parents?: { father?: string; mother?: string };
  instagram?: { username?: string };
};
type InvitationContent = {
  couple?: { bride?: PersonContent; groom?: PersonContent };
  event?: {
    date?: string; displayDate?: string; day?: string; coverEyebrow?: string; locationName?: string;
    locationCity?: string; mapsUrl?: string;
    akad?: { title?: string; time?: string }; resepsi?: { title?: string; time?: string };
    livestream?: { time?: string; url?: string };
  };
  media?: {
    music?: string; heroVideo?: string; logo?: string; logoMode?: LogoMode; photoMode?: PhotoMode; galleryVideo?: string;
    openingPhoto?: string; qrBannerPhoto?: string; religion?: ReligionKey;
    quote?: { text?: string; ref?: string; background?: string };
    greetingText?: string; introText?: string; ogImage?: string;
    gallery?: (string | { src: string; isLandscape: boolean })[];
    story?: { src: string; subtitle: string }[];
  };
  payment?: Partial<PaymentCard>[];
};

export default function EditInvitationPage() {
  const base = useDashboardBase();
  const router = useRouter();
  // Toast kanan atas bermerek + chip batas + warning field untuk
  // member maupun admin; tidak ada alert() bawaan browser.
  const isMember = base === "/dashboard";
  const { notify, toastNode, confirmDialog } = useMemberFormNotify(isMember);
  const [slugWarning, setSlugWarning] = useState("");
  const [dateWarning, setDateWarning] = useState("");
  const [savedAt, setSavedAt] = useState("");
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!isMember || !dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isMember, dirty]);
  const confirmLeave = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!dirty) return;
    e.preventDefault();
    const href = e.currentTarget.href;
    void confirmDialog("Perubahan belum tersimpan. Tetap tinggalkan halaman ini?", {
      confirmLabel: "Tinggalkan",
      danger: true,
    }).then((ok) => {
      if (ok) router.push(href);
    });
  };
  const [activeSection, setActiveSection] = useState("konfigurasi");
  const [openSections, setOpenSections] = useState<string[]>(["konfigurasi"]);
  const toggleSection = (id: string) => setOpenSections(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  useEffect(() => {
    const ids = ["konfigurasi","mempelai","acara","aset","kutipan","galeri","kisah","pembayaran"];
    const onScroll = () => {
      let current = "konfigurasi";
      for (const id of ids) { const el = document.getElementById(`form-${id}`); if (el && el.getBoundingClientRect().top <= 180) current = id; }
      setActiveSection(current);
    };
    // Reloading (or opening a link) with a section hash such as
    // #form-mempelai reopens that accordion section and scrolls to it
    // instead of landing at the top with only Konfigurasi open. The
    // edit form renders a skeleton while loading, so retry briefly
    // until the section exists.
    let restoreTimer: ReturnType<typeof setTimeout> | undefined;
    const restoreFromHash = () => {
      const id = window.location.hash.replace(/^#form-/, "");
      if (!ids.includes(id)) return false;
      setActiveSection(id);
      setOpenSections(prev => prev.includes(id) ? prev : [...prev, id]);
      let attempts = 0;
      const tryScroll = () => {
        const el = document.getElementById(`form-${id}`);
        if (el) { el.scrollIntoView({ block: "start" }); return; }
        if (++attempts < 50) restoreTimer = setTimeout(tryScroll, 100);
      };
      requestAnimationFrame(tryScroll);
      return true;
    };
    if (!restoreFromHash()) onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("hashchange", restoreFromHash);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("hashchange", restoreFromHash);
      if (restoreTimer) clearTimeout(restoreTimer);
    };
  }, []);
  const goToSection = (e: React.MouseEvent, id: string) => {
    e.preventDefault(); setActiveSection(id);
    setOpenSections(prev => prev.includes(id) ? prev : [...prev, id]);
    requestAnimationFrame(() => document.getElementById(`form-${id}`)?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: "start" }));
    history.replaceState(null, "", `#form-${id}`);
  };
  const params = useParams();
  const targetSlug = params.slug as string;

  const [invitationId, setInvitationId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("basic");
  
  // Basic Config
  const [slug, setSlug] = useState("");
  const [template, setTemplate] = useState("v1");
  const [isActive, setIsActive] = useState(true);

  // Couple Data
  const [bride, setBride] = useState({ shortName: "", fullName: "", label: "", parentsFather: "", parentsMother: "", igUser: "", photo: "" });
  const [groom, setGroom] = useState({ shortName: "", fullName: "", label: "", parentsFather: "", parentsMother: "", igUser: "", photo: "" });

  // Event Data
  const [event, setEvent] = useState({ 
    date: "", displayDate: "", day: "", coverEyebrow: "", locationName: "", locationCity: "", mapsUrl: "",
    akadTitle: "", akadTime: "", resepsiTitle: "", resepsiTime: "", livestreamTime: "", livestreamUrl: ""
  });

  // Media
  const [media, setMedia] = useState({
    music: "", heroVideo: "", logo: "", logoMode: "auto" as LogoMode, photoMode: "with-photo" as PhotoMode, galleryVideo: "", openingPhoto: "",
    qrBannerPhoto: "", religion: "" as ReligionKey | "", quoteText: "", quoteRef: "", quoteBackground: "",
    greetingText: "", introText: "", ogImage: ""
  });

  const [gallery, setGallery] = useState<{ src: string; isLandscape: boolean }[]>([]);
  const [stories, setStories] = useState<{ src: string; subtitle: string }[]>([]);
  const [paymentCards, setPaymentCards] = useState<PaymentCard[]>([]);
  const [manualDateText, setManualDateText] = useState(false);
  const [uploading, setUploading] = useState<{ [key: string]: boolean }>({});
  const [deletingGallerySrc, setDeletingGallerySrc] = useState<string | null>(null);
  const [featureLock, setFeatureLock] = useState<{
    label: string; video: boolean; music: boolean; galleryMax: number;
  } | null>(null);
  const [lightbox, setLightbox] = useState<{ src: string; type: "image" | "video" } | null>(null);
  const lightboxRef = useRef<HTMLDivElement | null>(null);
  useDialog(lightboxRef, Boolean(lightbox), () => setLightbox(null));
  const [planKey, setPlanKey] = useState<PlanKey | null>(null);
  const [originalTemplate, setOriginalTemplate] = useState<string | null>(null);
  const [brandingEnabled, setBrandingEnabled] = useState(false);
  const [initialBrandingEnabled, setInitialBrandingEnabled] = useState(false);

  const tabs = [
    { id: "basic", label: "Basic Info", icon: "⚙️" },
    { id: "couple", label: "The Couple", icon: "👩‍❤️‍👨" },
    { id: "event", label: "Detail Acara", icon: "📅" },
    { id: "media", label: "Media & Assets", icon: "🖼️" },
    { id: "gallery", label: "Gallery & Story", icon: "📸" },
    { id: "payment", label: "Payments", icon: "💳" },
  ];

  const fetchInvitation = useCallback(async () => {
    setLoading(true);
    const decodedSlug = decodeURIComponent(targetSlug);
    let data: Record<string, unknown> & { id: string; slug?: string; template_version?: string; is_active?: boolean; content?: InvitationContent };
    try {
      ({ data } = await adminFetch<{ data: typeof data }>(
        `/api/admin/invitations/${encodeURIComponent(decodedSlug)}`
      ));
    } catch (err) {
      notify("error", "Gagal memuat undangan: " + (err instanceof Error ? err.message : String(err)));
      router.push(base);
      return;
    } finally {
      setLoading(false);
    }
    
    if (data) {
      const entitlement = (data as { entitlement_type?: string }).entitlement_type;
      const packageCode = (data as { package_code?: string }).package_code;
      if (entitlement === "trial") {
        setFeatureLock({ label: "Trial", video: true, music: true, galleryMax: TRIAL.galleryMax });
      } else if (entitlement === "personal_package" && isPersonalPackageCode(packageCode)) {
        const plan = PERSONAL_PACKAGES[packageCode];
        setFeatureLock({ label: plan.name, video: !plan.backgroundVideo, music: false, galleryMax: plan.galleryMax });
      } else {
        setFeatureLock(null);
      }
      setPlanKey(planKeyForInvitation(entitlement, packageCode));
      setOriginalTemplate(data.template_version || "v1");
      const hasBranding = Boolean(
        (data.content as Record<string, unknown> | undefined)?.brandingSnapshot
      );
      setBrandingEnabled(hasBranding);
      setInitialBrandingEnabled(hasBranding);
      setInvitationId(data.id);
      setSlug(data.slug || "");
      setTemplate(data.template_version || "v1");
      setIsActive(data.is_active ?? true);
      const c = data.content || {};
      
      const b = c.couple?.bride || {};
      setBride({ 
        shortName: b.shortName || "", 
        fullName: b.fullName || "", 
        label: b.label || "", 
        parentsFather: b.parents?.father || "", 
        parentsMother: b.parents?.mother || "", 
        igUser: b.instagram?.username || "", 
        photo: b.photo || "" 
      });

      const g = c.couple?.groom || {};
      setGroom({ 
        shortName: g.shortName || "", 
        fullName: g.fullName || "", 
        label: g.label || "", 
        parentsFather: g.parents?.father || "", 
        parentsMother: g.parents?.mother || "", 
        igUser: g.instagram?.username || "", 
        photo: g.photo || "" 
      });

      const ev = c.event || {};
      const normalizedDate = normalizeIsoDateInput(ev.date, ev.displayDate);
      setEvent({ 
        date: normalizedDate, 
        displayDate: ev.displayDate || "", 
        day: ev.day || "", 
        coverEyebrow: ev.coverEyebrow || "",
        locationName: ev.locationName || "", 
        locationCity: ev.locationCity || "", 
        mapsUrl: ev.mapsUrl || "", 
        akadTitle: ev.akad?.title || "",
        akadTime: ev.akad?.time || "", 
        resepsiTitle: ev.resepsi?.title || "",
        resepsiTime: ev.resepsi?.time || "", 
        livestreamTime: ev.livestream?.time || "", 
        livestreamUrl: ev.livestream?.url || "" 
      });

      const m = c.media || {};
      setMedia({ 
        music: m.music || "", 
        heroVideo: m.heroVideo || "", 
        logo: m.logo || "",
        logoMode: resolveLogoMode(m.logoMode, m.logo),
        photoMode: resolvePhotoMode(m.photoMode),
        galleryVideo: m.galleryVideo || "", 
        openingPhoto: m.openingPhoto || "", 
        qrBannerPhoto: m.qrBannerPhoto || "", 
        religion: isReligionKey(m.religion) ? m.religion : "",
        quoteText: m.quote?.text || "", 
        quoteRef: m.quote?.ref || "",
        quoteBackground: m.quote?.background || "",
        greetingText: m.greetingText || "",
        introText: m.introText || "",
        ogImage: m.ogImage || ""
      });

      setGallery((m.gallery || []).map((img: string | { src: string; isLandscape: boolean }) => typeof img === 'string' ? { src: img, isLandscape: false } : img));
      setStories(m.story || []);
      
      const pCards = ((c.payment || []) as Partial<PaymentCard>[]).map((p) => ({
        bank: p.bank || "",
        holderName: p.holderName || "",
        accountNumber: p.accountNumber || "",
        isQris: !!p.isQris,
        isAddress: !!p.isAddress,
        address: p.address || "",
        images: {
          logo: p.images?.logo || "",
          logoLeft: p.images?.logoLeft || "",
          qrisImage: p.images?.qrisImage || "",
          chipImage: p.images?.chipImage || ""
        }
      }));
      setPaymentCards(pCards);
    }
    setLoading(false);
  }, [router, targetSlug]);

  useEffect(() => { if (targetSlug) fetchInvitation(); }, [fetchInvitation, targetSlug]);

  const applyUploadedUrl = (field: string, url: string) => {
      if (field === "bridePhoto") setBride(p => ({ ...p, photo: url }));
      else if (field === "groomPhoto") setGroom(p => ({ ...p, photo: url }));
      else if (field.startsWith("storyPhoto_")) {
        const idx = parseInt(field.split("_")[1]);
        setStories(prev => { const ns = [...prev]; if (ns[idx]) ns[idx] = { ...ns[idx], src: url }; return ns; });
      }
      else if (field.startsWith("paymentLogoLeft_")) {
        const idx = parseInt(field.split("_")[1]);
        setPaymentCards(prev => { const nc = [...prev]; if (nc[idx]) nc[idx] = { ...nc[idx], images: { ...nc[idx].images, logoLeft: url } }; return nc; });
      }
      else if (field.startsWith("paymentLogo_")) {
        const idx = parseInt(field.split("_")[1]);
        setPaymentCards(prev => { const nc = [...prev]; if (nc[idx]) nc[idx] = { ...nc[idx], images: { ...nc[idx].images, logo: url } }; return nc; });
      }
      else if (field.startsWith("paymentQris_")) {
        const idx = parseInt(field.split("_")[1]);
        setPaymentCards(prev => { const nc = [...prev]; if (nc[idx]) nc[idx] = { ...nc[idx], images: { ...nc[idx].images, qrisImage: url } }; return nc; });
      }
      else if (field.startsWith("paymentChip_")) {
        const idx = parseInt(field.split("_")[1]);
        setPaymentCards(prev => { const nc = [...prev]; if (nc[idx]) nc[idx] = { ...nc[idx], images: { ...nc[idx].images, chipImage: url } }; return nc; });
      }
      else setMedia(p => ({ ...p, [field]: url, ...(field === "logo" ? { logoMode: "upload" as LogoMode } : {}) }));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, field: string, folder: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!slug) {
       notify("warning", "Slug kosong. Pastikan data undangan sudah termuat.");
       return;
    }
    setUploading(prev => ({ ...prev, [field]: true }));
    const localPreviewUrl = URL.createObjectURL(file);
    applyUploadedUrl(field, localPreviewUrl);
    const fileExt = file.name.split('.').pop();
    const fileName = `${field}_${Math.random().toString(36).substring(2)}.${fileExt}`;
    const filePath = `${slug}/${folder}/${fileName}`;
    try {
      const prepared = await prepareUploadFile(file, folder);
      if (!prepared.ok) throw new Error(prepared.error);
      const formData = new FormData();
      formData.append('file', prepared.file);
      formData.append('path', filePath);

      const response = await fetch('/api/upload', {
        method: 'POST',
        headers: await authHeaders(),
        body: formData,
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Gagal mengunggah');
      
      const publicUrl = result.publicUrl;
      applyUploadedUrl(field, publicUrl);
      notify("success", result.processed ? "Berkas terunggah dan dikompresi agar storage hemat; QRIS tetap PNG tajam." : "Berkas terunggah apa adanya (sudah kecil dan pas, tanpa kompresi ulang).");
      URL.revokeObjectURL(localPreviewUrl);
    } catch (err) { notify("error", "Gagal mengunggah: " + (err instanceof Error ? err.message : String(err))); }
    finally { setUploading(prev => ({ ...prev, [field]: false })); }
  };

  const handleMultipleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    if (!slug) {
       notify("warning", "Slug kosong. Foto galeri belum dapat diunggah.");
       return;
    }
    const allowedFiles = featureLock
      ? Array.from(files).slice(0, Math.max(0, featureLock.galleryMax - gallery.length))
      : Array.from(files);
    if (allowedFiles.length === 0) {
      notify("warning", `Galeri ${featureLock?.label} maksimal ${featureLock?.galleryMax} foto.`);
      return;
    }
    if (allowedFiles.length < files.length) {
      notify("warning", `Hanya ${allowedFiles.length} foto ditambahkan: galeri ${featureLock?.label} maksimal ${featureLock?.galleryMax} foto.`);
    }
    setUploading(prev => ({ ...prev, gallery: true }));
    const localUrls = allowedFiles.map(f => URL.createObjectURL(f));
    setGallery(prev => [...prev, ...localUrls.map(src => ({ src, isLandscape: false }))]);
    const newUrls: string[] = [];
    let galleryFailures = 0;
    for (let i = 0; i < allowedFiles.length; i++) {
      const file = allowedFiles[i];
      const fileExt = file.name.split('.').pop();
      const fileName = `gallery_${Date.now()}_${i}.${fileExt}`;
      const filePath = `${slug}/gallery/${fileName}`;
      try {
        const prepared = await prepareUploadFile(file, "gallery");
        if (!prepared.ok) throw new Error(prepared.error);
        const formData = new FormData();
        formData.append('file', prepared.file);
        formData.append('path', filePath);

        const response = await fetch('/api/upload', {
          method: 'POST',
          headers: await authHeaders(),
          body: formData,
        });

        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Gagal mengunggah');
        newUrls.push(result.publicUrl);
      } catch (err) { console.error(err); galleryFailures += 1; }
    }
    setGallery(prev => { const kept = prev.filter(g => !localUrls.includes(g.src)); return [...kept, ...newUrls.map(src => ({ src, isLandscape: false }))]; });
    localUrls.forEach(u => URL.revokeObjectURL(u));
    setUploading(prev => ({ ...prev, gallery: false }));
    if (galleryFailures > 0) {
      notify("error", `${galleryFailures} foto galeri gagal diunggah. Foto lain yang berhasil tetap ditambahkan.`);
    } else if (newUrls.length > 0) {
      notify("success", `${newUrls.length} foto galeri terunggah dan otomatis dikompresi ke WebP.`);
    }
  };

  const removeGalleryPhoto = async (idx: number) => {
    const target = gallery[idx];
    if (!target || deletingGallerySrc) return;
    if (target.src.includes("/storage/v1/object/public/invitations/") || target.src.startsWith("https://assets.ulemika.id/")) {
      if (!(await confirmDialog("Hapus foto ini permanen dari storage Ulemika? Kuota storage akan dibebaskan dan foto tidak bisa dikembalikan, termasuk bila perubahan form dibatalkan.", { confirmLabel: "Hapus permanen", danger: true }))) return;
      setDeletingGallerySrc(target.src);
      try {
        const response = await fetch("/api/upload", {
          method: "DELETE",
          headers: await authHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ url: target.src }),
        });
        const payload = await response.json().catch(() => null);
        if (!response.ok) throw new Error(payload?.error || "Gagal menghapus foto");
      } catch (err) {
        notify("error", "Gagal menghapus foto: " + (err instanceof Error ? err.message : String(err)));
        return;
      } finally {
        setDeletingGallerySrc(null);
      }
    }
    setGallery(prev => removeGalleryBySrc(prev, target.src));
    setDirty(true);
    notify("success", "Foto galeri dihapus permanen dan referensinya dibersihkan dari undangan.");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log("Submit triggered. invitationId:", invitationId);
    
    if (!invitationId || invitationId === "undefined" || invitationId === "null") { 
      notify("error", "Data undangan belum termuat sempurna. Muat ulang halaman ini lalu coba simpan lagi.");
      return; 
    }
    if (!normalizeIsoDateInput(event.date)) {
      setDateWarning("Tanggal Acara (kalender YYYY-MM-DD) wajib diisi agar hitung mundur bekerja dengan benar.");
      notify("warning", "Tanggal Acara wajib diisi menggunakan pemilih tanggal.");
      setOpenSections(prev => prev.includes("acara") ? prev : [...prev, "acara"]);
      requestAnimationFrame(() => document.getElementById("form-event-date")?.focus());
      return;
    }
    
    setSaving(true);
    const content = {
      couple: {
        bride: { shortName: bride.shortName, fullName: bride.fullName, label: bride.label, parents: { father: bride.parentsFather, mother: bride.parentsMother }, instagram: { username: bride.igUser, url: `https://instagram.com/${bride.igUser.replace("@","")}` }, photo: bride.photo },
        groom: { shortName: groom.shortName, fullName: groom.fullName, label: groom.label, parents: { father: groom.parentsFather, mother: groom.parentsMother }, instagram: { username: groom.igUser, url: `https://instagram.com/${groom.igUser.replace("@","")}` }, photo: groom.photo }
      },
      event: {
        date: event.date, displayDate: event.displayDate, day: event.day,
        ...(event.coverEyebrow.trim() ? { coverEyebrow: event.coverEyebrow.trim() } : {}),
        locationName: event.locationName, locationCity: event.locationCity, mapsUrl: event.mapsUrl,
        akad: { ...(event.akadTitle.trim() ? { title: event.akadTitle.trim() } : {}), time: event.akadTime },
        resepsi: { ...(event.resepsiTitle.trim() ? { title: event.resepsiTitle.trim() } : {}), time: event.resepsiTime },
        livestream: { time: event.livestreamTime, url: event.livestreamUrl }
      },
      media: {
        music: media.music, heroVideo: media.heroVideo, logo: media.logo, logoMode: media.logoMode, photoMode: media.photoMode, openingPhoto: media.openingPhoto, galleryVideo: media.galleryVideo, qrBannerPhoto: media.qrBannerPhoto,
        ...(media.religion ? { religion: media.religion } : {}),
        quote: { 
          text: media.quoteText, 
          ref: media.quoteRef,
          background: media.quoteBackground
        }, 
        greetingText: media.greetingText,
        introText: media.introText,
        ogImage: media.ogImage,
        story: stories, gallery: gallery
      },
      payment: paymentCards.map(p => ({
        ...p,
        isQris: !!p.isQris,
        isAddress: !!p.isAddress
      })),
    };
    
    try {
      const response = await fetch(`/api/invitations/${invitationId}`, {
        method: 'PATCH',
        headers: await authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          slug, template_version: template, content, is_active: isActive,
          ...(brandingEnabled !== initialBrandingEnabled
            ? { brandingEnabled }
            : {}),
        }),
      });

      const result = await response.json();
      setSaving(false);

      if (!response.ok) {
        throw new Error(result.error || 'Gagal menyimpan perubahan');
      }

      setDirty(false);
      setSavedAt(nowWibTime());
      notify("success", "Perubahan berhasil disimpan.");
      // Member tetap di form agar toast + status tersimpan terlihat;
      // admin kembali ke daftar seperti sebelumnya.
      if (!isMember) router.push(base);
    } catch (err) {
      setSaving(false);
      console.error("API Error:", err);
      notify("error", err instanceof Error ? err.message : String(err));
    }
  };


  const derivedDate = (() => {
    if (!event.date) return null;
    const d = new Date(`${event.date}T00:00:00`);
    if (Number.isNaN(d.getTime())) return null;
    const day = new Intl.DateTimeFormat("id-ID", { weekday: "long" }).format(d);
    const displayDate = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(d);
    return { day, displayDate };
  })();
  const dateTextMismatch = !!derivedDate && (event.displayDate !== derivedDate.displayDate || event.day !== derivedDate.day);
  const handleEventDate = (value: string) => {
    if (dateWarning) setDateWarning("");
    const d = value ? new Date(`${value}T00:00:00`) : null;
    if (!manualDateText && d && !Number.isNaN(d.getTime())) {
      setEvent({ ...event, date: value,
        day: new Intl.DateTimeFormat("id-ID", { weekday: "long" }).format(d),
        displayDate: new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(d) });
    } else setEvent({ ...event, date: value });
  };
  const isVideo = (url: string) => url.toLowerCase().endsWith(".mp4") || url.toLowerCase().endsWith(".mov");
  const currentTabIdx = tabs.findIndex(t => t.id === activeTab);

  if (loading) return (
    <div className="w-full max-w-[1200px] mx-auto animate-fade-in" role="status" aria-label="Memuat form undangan"><p className="admin-p" style={{marginBottom:"1rem"}}>Memuat data undangan…</p>
      <div className="admin-skeleton h-8 w-48 mb-2"/>
      <div className="admin-skeleton h-4 w-64 mb-6"/>
      <div className="admin-skeleton h-16 w-full rounded-2xl mb-6"/>
      <div className="admin-card"><div className="admin-skeleton h-6 w-32 mb-4"/><div className="grid grid-cols-2 gap-6"><div className="admin-skeleton h-10 w-full rounded-lg"/><div className="admin-skeleton h-10 w-full rounded-lg"/></div></div>
    </div>
  );


  const requiredBySection: Record<string, number> = {
    konfigurasi: slug.trim() ? 0 : 1,
    mempelai: [bride.fullName, bride.shortName, groom.fullName, groom.shortName].filter(v => !v.trim()).length,
    acara: [event.date, event.locationName].filter(v => !v.trim()).length,
  };
  const requiredMissing = Object.values(requiredBySection).reduce((a, b) => a + b, 0);
  const sectionSummary: Record<string, string> = {
    konfigurasi: `${slug || "slug belum diisi"} · ${templateLabel(template)} · ${isActive ? "Aktif" : "Nonaktif"}`,
    mempelai: [bride.shortName || bride.fullName, groom.shortName || groom.fullName].filter(Boolean).join(" & ") || "Nama mempelai belum diisi",
    acara: event.displayDate ? `${event.displayDate}${event.locationName ? ` · ${event.locationName}` : ""}` : "Tanggal acara belum diisi",
    aset: `${[media.music, media.heroVideo, media.logo, media.openingPhoto, media.galleryVideo, media.qrBannerPhoto, media.ogImage].filter(Boolean).length} dari 7 aset terisi`,
    kutipan: media.quoteText ? "Kutipan terisi" : "Kutipan belum diisi",
    galeri: `${gallery.length} foto`,
    kisah: `${stories.length} kisah`,
    pembayaran: `${paymentCards.length} metode`,
  };
  const sectionProps = (id: string) => ({ id, summary: sectionSummary[id], missing: requiredBySection[id] || 0, open: openSections.includes(id), onToggle: toggleSection });
  const previewContent = {
    couple: {
      bride: { shortName: bride.shortName, fullName: bride.fullName, label: bride.label, parents: { father: bride.parentsFather, mother: bride.parentsMother }, instagram: { username: bride.igUser, url: `https://instagram.com/${bride.igUser.replace("@","")}` }, photo: bride.photo },
      groom: { shortName: groom.shortName, fullName: groom.fullName, label: groom.label, parents: { father: groom.parentsFather, mother: groom.parentsMother }, instagram: { username: groom.igUser, url: `https://instagram.com/${groom.igUser.replace("@","")}` }, photo: groom.photo }
    },
    event: {
      date: event.date, displayDate: event.displayDate, day: event.day,
      ...(event.coverEyebrow.trim() ? { coverEyebrow: event.coverEyebrow.trim() } : {}),
      locationName: event.locationName, locationCity: event.locationCity, mapsUrl: event.mapsUrl,
      akad: { ...(event.akadTitle.trim() ? { title: event.akadTitle.trim() } : {}), time: event.akadTime },
      resepsi: { ...(event.resepsiTitle.trim() ? { title: event.resepsiTitle.trim() } : {}), time: event.resepsiTime },
      livestream: { time: event.livestreamTime, url: event.livestreamUrl }
    },
    media: {
      music: media.music, heroVideo: media.heroVideo, logo: media.logo, logoMode: media.logoMode, photoMode: media.photoMode, openingPhoto: media.openingPhoto, galleryVideo: media.galleryVideo, qrBannerPhoto: media.qrBannerPhoto,
      ...(media.religion ? { religion: media.religion } : {}),
      quote: { text: media.quoteText, ref: media.quoteRef, background: media.quoteBackground }, greetingText: media.greetingText, introText: media.introText, ogImage: media.ogImage, story: stories, gallery: gallery
    },
    payment: paymentCards.map((p, i) => ({ ...p, id: String(i), isQris: !!p.isQris, isAddress: !!p.isAddress })),
  };

  return (
    <div className="admin-form-page w-full animate-fade-in" onInput={() => { if (isMember) setDirty(true); }}>
      {toastNode}
      <header className="mb-4 md:mb-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-lg md:text-2xl font-bold text-admin-text">Ubah Undangan</h1>
            <p className="admin-p text-xs md:text-sm">Mengubah <strong className="text-admin-text">/{slug}</strong></p>
          </div>
          <div className="hidden md:flex gap-3">
            <a href={`/${slug}/${template}`} target="_blank" rel="noreferrer" className="admin-btn admin-btn-ghost">Lihat Undangan</a><Link href={`${base}/guests/${slug}`} className="admin-btn admin-btn-ghost" onClick={confirmLeave}>Tamu &amp; Portal</Link><Link href={base} className="admin-btn admin-btn-ghost" onClick={confirmLeave}>Batal</Link>
            <button onClick={handleSubmit} disabled={saving || deletingGallerySrc !== null || Object.values(uploading).some(Boolean)} className="admin-btn admin-btn-primary">
              {saving ? (<><span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full" style={{animation:"spin .6s linear infinite"}}/> Menyimpan...</>) : (<><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg> Simpan Perubahan</>)}
            </button>
          </div>
        </div>
      </header>
      {isMember && <MemberLimitBar featureLock={featureLock} galleryCount={gallery.length} />}
      <nav className="admin-form-nav" aria-label="Navigasi bagian form">
        {[["konfigurasi","Konfigurasi"],["mempelai","Mempelai"],["acara","Acara"],["aset","Aset"],["kutipan","Kutipan"],["galeri","Galeri"],["kisah","Kisah"],["pembayaran","Pembayaran"]].map(([id,label]) => (
          <a key={id} href={`#form-${id}`} onClick={(e) => goToSection(e, id)} className={activeSection === id ? "active" : undefined} aria-current={activeSection === id ? "true" : undefined}>{label}</a>
        ))}
      </nav>

      {/* Main Form Content - Single Page Scroll */}
      <div className="admin-form-layout">
      <div className="admin-form-main">
      <div className="admin-form-body flex flex-col gap-6 pb-44 md:gap-8 md:pb-8">
        {/* Konfigurasi Section */}
        <FormSection {...sectionProps("konfigurasi")} title="Konfigurasi">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
              <div className="admin-form-group">
                <label className="admin-label" htmlFor="form-slug-input">Slug URL<RequiredMark /></label>
                <input id="form-slug-input" type="text" className="admin-input" aria-required="true" spellCheck={false} autoComplete="off" value={slug || ""} aria-invalid={isMember && slugWarning ? true : undefined} aria-describedby={isMember && slugWarning ? "slug-warning" : undefined} onChange={e => { setSlug(e.target.value); if (slugWarning) setSlugWarning(""); }} />
                <span className="admin-helper">{SITE_HOST}/<strong>{slug || '...'}</strong></span>
                {isMember && slugWarning && <p className="admin-form-warning" id="slug-warning" role="alert">{slugWarning}</p>}{slug !== decodeURIComponent(targetSlug) && <span className="admin-form-warning" role="alert">Mengubah slug akan memutus tautan undangan lama yang sudah dibagikan.</span>}
              </div>
              <TemplateTierField plan={planKey} value={template} onChange={setTemplate} currentTemplate={originalTemplate} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6" style={{ marginTop: "1.5rem" }}>
                <ReligiousPresetPanel
                  template={template}
                  media={{
                    religion: media.religion,
                    greetingText: media.greetingText,
                    introText: media.introText,
                    quoteText: media.quoteText,
                    quoteRef: media.quoteRef,
                  }}
                  eventTitles={{
                    akadTitle: event.akadTitle,
                    resepsiTitle: event.resepsiTitle,
                    coverEyebrow: event.coverEyebrow,
                  }}
                  onPatch={(nextMedia, nextEvent) => {
                    setMedia((prev) => ({ ...prev, ...nextMedia }));
                    if (nextEvent && Object.keys(nextEvent).length > 0) {
                      setEvent((prev) => ({ ...prev, ...nextEvent }));
                    }
                    if (isMember) setDirty(true);
                  }}
                />
              <PhotoModePanel mode={media.photoMode} onModeChange={(photoMode) => { setMedia((prev) => ({ ...prev, photoMode })); if (isMember) setDirty(true); }} />
                <LogoModePanel
                  template={template}
                  mode={media.logoMode}
                  logo={media.logo}
                  groomName={groom.shortName || groom.fullName}
                  brideName={bride.shortName || bride.fullName}
                  onModeChange={(logoMode) => { setMedia((prev) => ({ ...prev, logoMode })); if (isMember) setDirty(true); }}
                  onPreviewLogo={() => setLightbox({ src: media.logo, type: "image" })}
                  uploadControl={<label style={labelStyle}>Berkas Logo<input type="file" className="admin-file-input" title="Pilih berkas (dikompresi otomatis)" onChange={e => handleFileUpload(e, "logo", "media")} style={{ fontWeight: 400 }} /></label>}
                />
            </div>
            <div className="mt-6 pt-5" style={{borderTop:"1px solid #f1f5f9"}}>
              <label className="admin-toggle">
                <input type="checkbox" checked={isActive} onChange={() => setIsActive(!isActive)} />
                <div className="admin-toggle-track"/>
                <span className="admin-toggle-label">{isActive ? "Aktif — undangan dapat dibuka tamu" : "Nonaktif — undangan disembunyikan dari tamu"}</span>
              </label><p className="admin-helper" style={{marginTop:"0.5rem"}}>Aktif berarti undangan langsung dapat dibuka tamu setelah disimpan. Nonaktifkan bila masih disiapkan.</p>
            </div>
            {planKey && brandingRight(planKey) !== "none" && (
              <div className="mt-6 pt-5" style={{borderTop:"1px solid #f1f5f9"}}>
                <label className="admin-toggle">
                  <input type="checkbox" checked={brandingEnabled} onChange={() => setBrandingEnabled(!brandingEnabled)} />
                  <div className="admin-toggle-track"/>
                  <span className="admin-toggle-label">Tampilkan branding vendor di undangan ini</span>
                </label>
                <p className="admin-helper" style={{marginTop:"0.5rem"}}>
                  {brandingRight(planKey) === "white_label"
                    ? "White-label penuh: logo + nama brand menggantikan kredit Ulemika."
                    : "Logo + nama brand tampil berdampingan dengan kredit kecil “Dibuat dengan Ulemika”."}
                  {" "}Menyalakan ulang membekukan snapshot profil branding saat ini; snapshot lama tidak berubah sendiri.
                </p>
              </div>
            )}
        </FormSection>

        {/* The Couple Section */}
        <FormSection {...sectionProps("mempelai")} title="Mempelai">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-8">
            <div className="admin-card">
              <h2 className="admin-h2" style={{ marginBottom: "1.5rem" }}>Mempelai Wanita</h2>
              <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
                <div><label style={labelStyle}>Nama Lengkap<RequiredMark /><input aria-required="true" type="text" className="admin-input" value={bride.fullName || ""} onChange={e => setBride({...bride, fullName: e.target.value})}  style={{ fontWeight: 400 }} /></label></div>
                <div><label style={labelStyle}>Nama Panggilan<RequiredMark /><input aria-required="true" type="text" className="admin-input" value={bride.shortName || ""} onChange={e => setBride({...bride, shortName: e.target.value})}  style={{ fontWeight: 400 }} /></label></div>
                <div><label style={labelStyle}>Label (mis. Putri dari)<input type="text" className="admin-input" placeholder="mis. Putri pertama dari" value={bride.label || ""} onChange={e => setBride({...bride, label: e.target.value})}  style={{ fontWeight: 400 }} /></label></div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
                  <div><label style={labelStyle}>Ayah<input type="text" className="admin-input" value={bride.parentsFather || ""} onChange={e => setBride({...bride, parentsFather: e.target.value})}  style={{ fontWeight: 400 }} /></label></div>
                  <div><label style={labelStyle}>Ibu<input type="text" className="admin-input" value={bride.parentsMother || ""} onChange={e => setBride({...bride, parentsMother: e.target.value})}  style={{ fontWeight: 400 }} /></label></div>
                </div>
                <AdvancedFields><div><label style={labelStyle}>Instagram<input type="text" className="admin-input" placeholder="username tanpa @" value={bride.igUser || ""} onChange={e => setBride({...bride, igUser: e.target.value})}  style={{ fontWeight: 400 }} /></label></div></AdvancedFields>
                <div>
                  <label style={labelStyle}>Foto<input type="file" className="admin-file-input" title="Pilih berkas (dikompresi otomatis)" onChange={e => handleFileUpload(e, "bridePhoto", "couple")}  style={{ fontWeight: 400 }} /></label>
                  {bride.photo && <button type="button" aria-label="Perbesar pratinjau" style={{ ...previewWrapperStyle, padding: 0 }} onClick={() => setLightbox({ src: bride.photo, type: "image" })}><img src={bride.photo} alt="Preview foto mempelai wanita" loading="lazy" decoding="async" style={previewImgStyle} /></button>}
                </div>
              </div>
            </div>
            <div className="admin-card">
              <h2 className="admin-h2" style={{ marginBottom: "1.5rem" }}>Mempelai Pria</h2>
              <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
                <div><label style={labelStyle}>Nama Lengkap<RequiredMark /><input aria-required="true" type="text" className="admin-input" value={groom.fullName || ""} onChange={e => setGroom({...groom, fullName: e.target.value})}  style={{ fontWeight: 400 }} /></label></div>
                <div><label style={labelStyle}>Nama Panggilan<RequiredMark /><input aria-required="true" type="text" className="admin-input" value={groom.shortName || ""} onChange={e => setGroom({...groom, shortName: e.target.value})}  style={{ fontWeight: 400 }} /></label></div>
                <div><label style={labelStyle}>Label (mis. Putri dari)<input type="text" className="admin-input" placeholder="mis. Putra pertama dari" value={groom.label || ""} onChange={e => setGroom({...groom, label: e.target.value})}  style={{ fontWeight: 400 }} /></label></div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
                  <div><label style={labelStyle}>Ayah<input type="text" className="admin-input" value={groom.parentsFather || ""} onChange={e => setGroom({...groom, parentsFather: e.target.value})}  style={{ fontWeight: 400 }} /></label></div>
                  <div><label style={labelStyle}>Ibu<input type="text" className="admin-input" value={groom.parentsMother || ""} onChange={e => setGroom({...groom, parentsMother: e.target.value})}  style={{ fontWeight: 400 }} /></label></div>
                </div>
                <AdvancedFields><div><label style={labelStyle}>Instagram<input type="text" className="admin-input" placeholder="username tanpa @" value={groom.igUser || ""} onChange={e => setGroom({...groom, igUser: e.target.value})}  style={{ fontWeight: 400 }} /></label></div></AdvancedFields>
                <div>
                  <label style={labelStyle}>Foto<input type="file" className="admin-file-input" title="Pilih berkas (dikompresi otomatis)" onChange={e => handleFileUpload(e, "groomPhoto", "couple")}  style={{ fontWeight: 400 }} /></label>
                  {groom.photo && <button type="button" aria-label="Perbesar pratinjau" style={{ ...previewWrapperStyle, padding: 0 }} onClick={() => setLightbox({ src: groom.photo, type: "image" })}><img src={groom.photo} alt="Preview foto mempelai pria" loading="lazy" decoding="async" style={previewImgStyle} /></button>}
                </div>
              </div>
            </div>
        </div>
        </FormSection>

        {/* Event Section */}
        <FormSection {...sectionProps("acara")} title="Detail Acara">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 md:gap-6 mb-6">
              <div><label style={labelStyle} htmlFor="form-event-date">Tanggal Acara<RequiredMark /><input id="form-event-date" aria-required="true" required type="date" className="admin-input" value={event.date || ""} aria-invalid={(dateWarning || (isMember && event.date && event.date < todayWib())) ? true : undefined} aria-describedby={dateWarning ? "event-date-required-warning" : isMember && event.date && event.date < todayWib() ? "event-date-warning" : undefined} onChange={e => handleEventDate(e.target.value)}  style={{ fontWeight: 400 }} /></label>{dateWarning && <p className="admin-form-warning" id="event-date-required-warning" role="alert">{dateWarning}</p>}{isMember && event.date && event.date < todayWib() && <p className="admin-form-warning" id="event-date-warning" role="alert">Tanggal acara sudah lewat. Hitung mundur akan menunjukkan 00 sampai tanggal diperbarui.</p>}</div>
              <div><label style={labelStyle}>Tanggal Tampil<input type="text" className="admin-input" value={event.displayDate || ""} readOnly={!manualDateText} onChange={e => setEvent({...event, displayDate: e.target.value})}  style={{ fontWeight: 400 }} /></label></div>
              <div><label style={labelStyle}>Hari<input type="text" className="admin-input" value={event.day || ""} readOnly={!manualDateText} onChange={e => setEvent({...event, day: e.target.value})}  style={{ fontWeight: 400 }} /></label></div>
            </div>
            <AdvancedFields><label className="admin-form-check"><input type="checkbox" checked={manualDateText} onChange={e => setManualDateText(e.target.checked)} /> Ubah tanggal tampil & hari secara manual</label>
            <p className="admin-helper">Tanggal tampil dan hari otomatis mengikuti Tanggal Acara agar hitung mundur tidak berbeda.</p>
            {dateTextMismatch && <p className="admin-form-warning" role="alert">Tanggal tampil/hari tidak cocok dengan Tanggal Acara{derivedDate ? ` (seharusnya ${derivedDate.day}, ${derivedDate.displayDate})` : ""}. Samakan agar hitung mundur benar.</p>}</AdvancedFields>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 md:gap-6 mb-6">
              <div><label style={labelStyle}>Nama Lokasi<RequiredMark /><input aria-required="true" type="text" className="admin-input" value={event.locationName || ""} onChange={e => setEvent({...event, locationName: e.target.value})}  style={{ fontWeight: 400 }} /></label></div>
              <div><label style={labelStyle}>Alamat / Kota Lokasi<input type="text" className="admin-input" placeholder="mis. Jl. Merdeka No. 1, Ketapang" value={event.locationCity || ""} onChange={e => setEvent({...event, locationCity: e.target.value})}  style={{ fontWeight: 400 }} /></label></div>
              <div><label style={labelStyle}>Tautan Google Maps<input type="text" className="admin-input" value={event.mapsUrl || ""} onChange={e => setEvent({...event, mapsUrl: e.target.value})}  style={{ fontWeight: 400 }} /></label></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
              <div><label style={labelStyle}>Judul Acara 1<input type="text" className="admin-input" placeholder="mis. Akad Nikah / Pemberkatan / Pawiwahan" value={event.akadTitle || ""} onChange={e => setEvent({...event, akadTitle: e.target.value})} style={{ fontWeight: 400 }} /></label></div>
              <div><label style={labelStyle}>Waktu {event.akadTitle || "Akad / Pemberkatan"}<input type="text" className="admin-input" placeholder="mis. 08.00 WIB - Selesai" value={event.akadTime || ""} onChange={e => setEvent({...event, akadTime: e.target.value})}  style={{ fontWeight: 400 }} /></label></div>
              <div><label style={labelStyle}>Judul Acara 2<input type="text" className="admin-input" placeholder="mis. Resepsi / Walimah" value={event.resepsiTitle || ""} onChange={e => setEvent({...event, resepsiTitle: e.target.value})} style={{ fontWeight: 400 }} /></label></div>
              <div><label style={labelStyle}>Waktu {event.resepsiTitle || "Resepsi"}<input type="text" className="admin-input" placeholder="mis. 11.00 - 14.00 WIB" value={event.resepsiTime || ""} onChange={e => setEvent({...event, resepsiTime: e.target.value})}  style={{ fontWeight: 400 }} /></label></div>
              <AdvancedFields><div><label style={labelStyle}>Label Pembuka Sampul<input type="text" className="admin-input" placeholder="mis. Walimatul 'Urs / Pemberkatan / Pawiwahan" value={event.coverEyebrow || ""} onChange={e => setEvent({...event, coverEyebrow: e.target.value})} style={{ fontWeight: 400 }} /></label></div></AdvancedFields>
              <AdvancedFields><div><label style={labelStyle}>Waktu Siaran Langsung<input type="text" className="admin-input" value={event.livestreamTime || ""} onChange={e => setEvent({...event, livestreamTime: e.target.value})}  style={{ fontWeight: 400 }} /></label></div></AdvancedFields>
              <AdvancedFields><div><label style={labelStyle}>Tautan Siaran Langsung<input type="text" className="admin-input" value={event.livestreamUrl || ""} onChange={e => setEvent({...event, livestreamUrl: e.target.value})}  style={{ fontWeight: 400 }} /></label></div></AdvancedFields>
            </div>

        </FormSection>

        {/* Media & Assets Section */}
        <div className="flex flex-col gap-6 md:gap-8">
            <FormSection {...sectionProps("aset")} title="Berkas Aset"><p className="admin-helper" style={{marginBottom:"1rem"}}>Klik kotak unggah untuk memilih berkas. Foto dikompresi otomatis hemat kualitas HP (WebP, logo dan QRIS tetap tajam), video MP4/WebM/MOV maks. 60 detik menjadi 720p, musik maks. 10 menit menjadi AAC 128 kbps. Pratinjau muncul setelah terunggah.</p>
              <div className="admin-asset-grid">
                <div>
                  <label style={labelStyle}>Musik Latar{featureLock?.music ? ` (tidak tersedia di ${featureLock.label})` : ""}<input type="file" className="admin-file-input" title="Pilih berkas (dikompresi otomatis)" disabled={Boolean(featureLock?.music)} onChange={e => handleFileUpload(e, "music", "media")}  style={{ fontWeight: 400 }} /></label>
                  {media.music && <div style={{ marginTop: 10 }}><audio src={media.music} controls style={{ width: "100%", height: 32 }} /></div>}
                </div>
                <div>
                  <label style={labelStyle}>Media Utama (Hero){featureLock?.video ? " — gambar saja, video hanya Paket Premium" : ""}<input type="file" className="admin-file-input" title="Pilih berkas (dikompresi otomatis)" accept={featureLock?.video ? "image/*" : undefined} onChange={e => handleFileUpload(e, "heroVideo", "media")}  style={{ fontWeight: 400 }} /></label>
                  {media.heroVideo && <button type="button" aria-label="Perbesar pratinjau" style={{ ...previewWrapperStyle, padding: 0 }} onClick={() => setLightbox({ src: media.heroVideo, type: isVideo(media.heroVideo) ? "video" : "image" })}>{isVideo(media.heroVideo) ? <video src={media.heroVideo} style={previewImgStyle} muted loop /> : <img src={media.heroVideo} alt="Preview media hero" style={previewImgStyle} />}</button>}
                </div>
                <div>
                  <label style={labelStyle}>Foto Pembuka<input type="file" className="admin-file-input" title="Pilih berkas (dikompresi otomatis)" onChange={e => handleFileUpload(e, "openingPhoto", "media")}  style={{ fontWeight: 400 }} /></label>
                  {media.openingPhoto && <button type="button" aria-label="Perbesar pratinjau" style={{ ...previewWrapperStyle, padding: 0 }} onClick={() => setLightbox({ src: media.openingPhoto, type: "image" })}><img src={media.openingPhoto} alt="Preview foto pembuka" loading="lazy" decoding="async" style={previewImgStyle} /></button>}
                </div>
                <div>
                  <label style={labelStyle}>Video Galeri{featureLock?.video ? " (hanya Paket Premium)" : ""}<input type="file" className="admin-file-input" title="Pilih berkas (dikompresi otomatis)" disabled={Boolean(featureLock?.video)} onChange={e => handleFileUpload(e, "galleryVideo", "media")}  style={{ fontWeight: 400 }} /></label>
                  {media.galleryVideo && <button type="button" aria-label="Perbesar pratinjau" style={{ ...previewWrapperStyle, padding: 0 }} onClick={() => setLightbox({ src: media.galleryVideo, type: "video" })}><video src={media.galleryVideo} style={previewImgStyle} muted loop /></button>}
                </div>
                <div>
                  <label style={labelStyle}>Banner QR<input type="file" className="admin-file-input" title="Pilih berkas (dikompresi otomatis)" onChange={e => handleFileUpload(e, "qrBannerPhoto", "media")}  style={{ fontWeight: 400 }} /></label>
                  {media.qrBannerPhoto && <button type="button" aria-label="Perbesar pratinjau" style={{ ...previewWrapperStyle, padding: 0 }} onClick={() => setLightbox({ src: media.qrBannerPhoto, type: "image" })}><img src={media.qrBannerPhoto} alt="Preview foto banner QR" loading="lazy" decoding="async" style={previewImgStyle} /></button>}
                </div>
                <div>
                  <label style={labelStyle}>Gambar Pratinjau Tautan<input type="file" className="admin-file-input" title="Pilih berkas (dikompresi otomatis)" onChange={e => handleFileUpload(e, "ogImage", "media")}  style={{ fontWeight: 400 }} /></label>
                  {media.ogImage && <button type="button" aria-label="Perbesar pratinjau" style={{ ...previewWrapperStyle, padding: 0 }} onClick={() => setLightbox({ src: media.ogImage, type: "image" })}><img src={media.ogImage} alt="Preview gambar Open Graph" loading="lazy" decoding="async" style={previewImgStyle} /></button>}
                  <span className="admin-helper">Gambar ini tampil saat tautan dibagikan ke WhatsApp/Instagram.</span>
                </div>
              </div>
            </FormSection>
            <FormSection {...sectionProps("kutipan")} title="Kutipan & Teks">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-x-8 md:gap-y-5 admin-quote-grid">
                <div className="md:col-span-2">
                  <label style={labelStyle}>Teks Salam<input type="text" className="admin-input" placeholder="mis. Shalom / Om Swastyastu / Namo Buddhaya / Assalamu'alaikum" value={media.greetingText} onChange={e => setMedia({...media, greetingText: e.target.value})}  style={{ fontWeight: 400 }} /></label>
                  
                </div>
                <div className="md:col-span-2">
                  <label style={labelStyle}>Teks Pengantar Undangan<textarea className="admin-input" style={{ fontWeight: 400, minHeight: "140px" }} placeholder="Sesuaikan pengantar doa atau gunakan pilihan tradisi / agama di atas..." value={media.introText} onChange={e => setMedia({...media, introText: e.target.value})} /></label>

                </div>
                <div className="md:col-span-2">
                  <label style={labelStyle}>Teks Kutipan<textarea className="admin-input" style={{ fontWeight: 400, minHeight: "160px" }} value={media.quoteText || ""} onChange={e => setMedia({...media, quoteText: e.target.value})} /></label>
                </div>
                <div>
                  <label style={labelStyle}>Sumber Kutipan<input type="text" className="admin-input" value={media.quoteRef || ""} onChange={e => setMedia({...media, quoteRef: e.target.value})}  style={{ fontWeight: 400 }} /></label>
                  
                </div>
                <div>
                  <label style={labelStyle}>Gambar Latar Kutipan</label>
                  <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
                    <input type="file" className="admin-file-input" title="Pilih berkas (dikompresi otomatis)" accept="image/*" onChange={e => handleFileUpload(e, "quoteBackground", "quote")} />
                    {uploading.quoteBackground && <span style={{ fontSize: "12px", color: "var(--primary)" }}>Mengunggah...</span>}
                    {media.quoteBackground && <span style={{ fontSize: "12px", color: "green" }}>✓ Terunggah</span>}
                  </div>
                  {media.quoteBackground && (
                    <div style={{ marginTop: "0.5rem" }}>
                      <img src={media.quoteBackground} alt="Pratinjau latar kutipan" style={{ width: "100px", height: "auto", borderRadius: "8px", border: "1px solid #ddd" }} />
                    </div>
                  )}
                </div>
              </div>
            </FormSection>
          </div>

        {/* Gallery & Stories Section */}
        <div className="flex flex-col gap-6 md:gap-8">
            <FormSection {...sectionProps("galeri")} title="Galeri"><p className="admin-helper" style={{marginBottom:"1rem"}}>Pilih beberapa foto sekaligus (JPG/PNG/WebP, foto dikompresi otomatis; video maks. 60 detik, musik maks. 10 menit).{featureLock ? ` Galeri ${featureLock.label} maksimal ${featureLock.galleryMax} foto (${gallery.length}/${featureLock.galleryMax}).` : ""}</p>
              <input type="file" multiple className="admin-input" disabled={Boolean(featureLock && gallery.length >= featureLock.galleryMax)} onChange={handleMultipleUpload} />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: "1rem", marginTop: "1.5rem" }}>
                {gallery.map((item, idx) => (
                  <div key={idx} style={{ position: "relative", borderRadius: "12px", overflow: "hidden", border: "1px solid #eee", boxShadow: "0 2px 8px rgba(0,0,0,0.05)", backgroundColor: "white", padding: "8px" }}>
                    <div style={{ fontSize: "10px", fontWeight: "bold", marginBottom: "6px", color: "var(--admin-primary)" }}>Foto #{idx + 1}</div>
                    <div style={{ position: "relative", aspectRatio: "1/1", borderRadius: "8px", overflow: "hidden", marginBottom: "8px" }}>
                      <button type="button" aria-label={`Perbesar foto galeri ${idx + 1}`} style={{ display: "block", width: "100%", height: "100%", padding: 0, border: "none", background: "none", cursor: "zoom-in" }} onClick={() => setLightbox({ src: item.src, type: "image" })}><img src={item.src} alt={`Preview foto galeri ${idx + 1}`} loading="lazy" decoding="async" style={{ width: "100%", height: "100%", objectFit: "cover" }} /></button>
                      <button type="button" aria-label={`Hapus foto galeri ${idx + 1}`} title="Hapus foto" disabled={deletingGallerySrc !== null} onClick={() => void removeGalleryPhoto(idx)} style={{ ...removeBtnStyle, opacity: deletingGallerySrc === item.src ? 0.55 : 1 }}>{deletingGallerySrc === item.src ? "…" : "×"}</button>
                    </div>
                    <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11px", cursor: "pointer", color: "#64748b" }}>
                      <input 
                        type="checkbox" 
                        checked={item.isLandscape} 
                        onChange={e => {
                          setGallery(prev => prev.map((g, i) => i === idx ? { ...g, isLandscape: e.target.checked } : g));
                          setDirty(true);
                        }} 
                      />
                      Format lanskap
                    </label>
                  </div>
                ))}
              </div>
            </FormSection>
            <FormSection {...sectionProps("kisah")} title="Kisah Cinta">
              <button className="admin-btn admin-btn-ghost" onClick={() => setStories([...stories, { src: "", subtitle: "" }])}>+ Tambah Kisah</button>
              <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem", marginTop: "1.5rem" }}>
                {stories.map((s, i) => (
                  <div key={i} className="grid grid-cols-1 md:grid-cols-[140px_minmax(0,1fr)_auto] gap-4 md:gap-6" style={{ border: "1px solid #eee", padding: "1rem", borderRadius: "16px", backgroundColor: "#f9fafb" }}>
                    <div>
                      <div className="admin-story-title">Kisah {i + 1}</div><label style={labelStyle}>Foto<input type="file" className="admin-file-input" title="Pilih berkas (dikompresi otomatis)" onChange={e => handleFileUpload(e, `storyPhoto_${i}`, "story")} style={{ fontWeight: 400, fontSize: "11px", marginBottom: 8 }} /></label>
                      {s.src && <button type="button" aria-label="Perbesar pratinjau" style={{ ...previewWrapperStyle, width: "100%", height: 100, cursor: "zoom-in", padding: 0 }} onClick={() => setLightbox({ src: s.src, type: "image" })}><img src={s.src} alt={`Preview foto love story ${i + 1}`} loading="lazy" decoding="async" style={previewImgStyle} /></button>}
                    </div>
                    <div>
                      <label style={labelStyle}>Cerita<textarea placeholder="Ceritakan momen ini..." className="admin-input" style={{ fontWeight: 400, minHeight: "80px" }} value={s.subtitle || ""} onChange={e => { const ns = [...stories]; ns[i].subtitle = e.target.value; setStories(ns); }} /></label>
                    </div>
                    <button type="button" className="admin-delete-btn" onClick={() => setStories(stories.filter((_, idx) => idx !== i))}>Hapus Kisah</button>
                  </div>
                ))}
              </div>
            </FormSection>
          </div>

        {/* Payment Section */}
        <FormSection {...sectionProps("pembayaran")} title="Pembayaran / Amplop Digital">
            {paymentCards.map((p, i) => (
              <div key={i} style={{ border: "1px solid #eee", padding: 15, marginBottom: 15, borderRadius: 12 }}><div className="admin-story-title">Metode {i + 1}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  <div><label style={labelStyle}>Bank / Judul<input type="text" className="admin-input" value={p.bank || ""} onChange={e => { setPaymentCards(prev => { const nc = [...prev]; nc[i] = { ...nc[i], bank: e.target.value }; return nc; }); }}  style={{ fontWeight: 400 }} /></label></div>
                  <div><label style={labelStyle}>Nama Pemilik<input type="text" className="admin-input" value={p.holderName || ""} onChange={e => { setPaymentCards(prev => { const nc = [...prev]; nc[i] = { ...nc[i], holderName: e.target.value }; return nc; }); }}  style={{ fontWeight: 400 }} /></label></div>
                  {!p.isAddress && <div><label style={labelStyle}>Nomor Rekening<input type="text" className="admin-input" value={p.accountNumber || ""} onChange={e => { setPaymentCards(prev => { const nc = [...prev]; nc[i] = { ...nc[i], accountNumber: e.target.value }; return nc; }); }}  style={{ fontWeight: 400 }} /></label></div>}
                </div>
                {p.isAddress && (
                   <div style={{ marginTop: 10 }}>
                     <label style={labelStyle}>Alamat Pengiriman Kado<textarea className="admin-input" style={{ fontWeight: 400, minHeight: "60px" }} value={p.address || ""} onChange={e => { setPaymentCards(prev => { const nc = [...prev]; nc[i] = { ...nc[i], address: e.target.value }; return nc; }); }} /></label>
                   </div>
                )}
                <div style={{ display: "flex", gap: 20, marginTop: 15 }}>
                   <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer" }}><input type="checkbox" checked={!!p.isQris} onChange={e => { setPaymentCards(prev => { const nc = [...prev]; nc[i] = { ...nc[i], isQris: e.target.checked, isAddress: e.target.checked ? false : nc[i].isAddress }; return nc; }); }} /> Metode QRIS</label>
                   <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer" }}><input type="checkbox" checked={!!p.isAddress} onChange={e => { setPaymentCards(prev => { const nc = [...prev]; nc[i] = { ...nc[i], isAddress: e.target.checked, isQris: e.target.checked ? false : nc[i].isQris }; return nc; }); }} /> Alamat Kado</label>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 15, marginTop: 15 }}>
                   {!p.isAddress && (
                     <div>
                       <label style={labelStyle}>Logo Bank<input type="file" className="admin-file-input" title="Pilih berkas (dikompresi otomatis)" onChange={e => handleFileUpload(e, `paymentLogo_${i}`, "payment")}  style={{ fontWeight: 400 }} /></label>
                       {p.images?.logo && <button type="button" aria-label="Perbesar pratinjau" style={{...previewWrapperStyle, backgroundColor:"#334155", padding:8}} onClick={() => setLightbox({ src: p.images.logo, type: "image" })}><img src={p.images.logo} alt="Preview logo bank" loading="lazy" decoding="async" style={previewImgStyle} /></button>}
                     </div>
                   )}
                   {p.isQris && (
                     <>
                       <div>
                         <label style={labelStyle}>Logo QRIS<input type="file" className="admin-file-input" title="Pilih berkas (dikompresi otomatis)" onChange={e => handleFileUpload(e, `paymentLogoLeft_${i}`, "payment")}  style={{ fontWeight: 400 }} /></label>
                         {p.images?.logoLeft && <button type="button" aria-label="Perbesar pratinjau" style={{...previewWrapperStyle, backgroundColor:"#334155", padding:8}} onClick={() => setLightbox({ src: p.images.logoLeft, type: "image" })}><img src={p.images.logoLeft} alt="Preview logo QRIS" loading="lazy" decoding="async" style={previewImgStyle} /></button>}
                       </div>
                       <div>
                         <label style={labelStyle}>Gambar Kode QRIS<input type="file" className="admin-file-input" title="Pilih berkas (dikompresi otomatis)" onChange={e => handleFileUpload(e, `paymentQris_${i}`, "payment")}  style={{ fontWeight: 400 }} /></label>
                         {p.images?.qrisImage && <button type="button" aria-label="Perbesar pratinjau" style={{ ...previewWrapperStyle, padding: 0 }} onClick={() => setLightbox({ src: p.images.qrisImage, type: "image" })}><img src={p.images.qrisImage} alt="Preview kode QRIS" loading="lazy" decoding="async" style={previewImgStyle} /></button>}
                       </div>
                     </>
                   )}
                   {!p.isAddress && (
                     <div>
                       <label style={labelStyle}>Gambar Chip Kartu<input type="file" className="admin-file-input" title="Pilih berkas (dikompresi otomatis)" onChange={e => handleFileUpload(e, `paymentChip_${i}`, "payment")}  style={{ fontWeight: 400 }} /></label>
                       {p.images?.chipImage && <button type="button" aria-label="Perbesar pratinjau" style={{ ...previewWrapperStyle, padding: 0 }} onClick={() => setLightbox({ src: p.images.chipImage, type: "image" })}><img src={p.images.chipImage} alt="Preview chip kartu" loading="lazy" decoding="async" style={previewImgStyle} /></button>}
                     </div>
                   )}
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 15 }}>
                  <button type="button" className="admin-delete-btn" onClick={() => setPaymentCards(paymentCards.filter((_, idx) => idx !== i))}>Hapus Metode</button>
                </div>
              </div>
            ))}
            <button className="admin-btn admin-btn-ghost" onClick={() => setPaymentCards([...paymentCards, { bank: "", holderName: "", accountNumber: "", isQris: false, isAddress: false, address: "", images: { logo: "", logoLeft: "", qrisImage: "", chipImage: "" } }])}>+ Tambah Metode</button>
        </FormSection>
      </div>

      </div>
      <InvitationPreview template={template} slug={slug} content={previewContent} uploading={Object.values(uploading).some(Boolean)} />
      </div>

      {/* Sticky Action Bar */}
      <div className="admin-sticky-bar">
         {isMember && savedAt && !dirty && <span className="member-saved-status" role="status">Tersimpan {savedAt} WIB</span>}
         {isMember && dirty && <span className="member-saved-status member-saved-dirty" role="status">Perubahan belum tersimpan</span>}
         <span className="admin-required-summary" role="status">{requiredMissing > 0 ? `${requiredMissing} field wajib belum terisi` : "Semua field wajib terisi"}</span>
         <Link href={base} className="admin-btn admin-btn-ghost" style={{ minHeight: 44 }} onClick={confirmLeave}>
           Batal
         </Link>
         <button type="button" onClick={handleSubmit} disabled={saving || deletingGallerySrc !== null || Object.values(uploading).some(Boolean)} className="admin-btn admin-btn-primary" style={{ minHeight: 44, width: "100%", maxWidth: "300px" }}>
            {saving ? (<><span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full" style={{animation:"spin .6s linear infinite"}}/> Menyimpan...</>) : (<><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg> Simpan Perubahan</>)}
         </button>
      </div>

      {/* Lightbox Modal */}
      {lightbox && (
        <div ref={lightboxRef} tabIndex={-1} style={lightboxOverlayStyle} role="dialog" aria-modal="true" aria-label="Pratinjau ukuran penuh" onClick={() => setLightbox(null)}>
          <button type="button" autoFocus aria-label="Tutup pratinjau" style={lightboxCloseStyle} onClick={() => setLightbox(null)}>×</button>
          <div style={lightboxContentStyle} onClick={e => e.stopPropagation()}>
            {lightbox.type === "image" ? (
              <img src={lightbox.src} alt="Preview gambar ukuran penuh" style={{ maxWidth: "100%", maxHeight: "90vh", borderRadius: 12 }} />
            ) : (
              <video src={lightbox.src} controls autoPlay style={{ maxWidth: "100%", maxHeight: "90vh", borderRadius: 12 }} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const labelStyle: React.CSSProperties = { display: "block", fontSize: "0.8125rem", fontWeight: 600, color: "#475569", marginBottom: "0.375rem" };
const previewWrapperStyle: React.CSSProperties = { position: "relative", width: 80, height: 80, borderRadius: 12, overflow: "hidden", marginTop: 10, border: "1px solid #eee", backgroundColor: "#f3f4f6", cursor: "zoom-in" };
const previewImgStyle: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover" };
const removeBtnStyle: React.CSSProperties = { position: "absolute", top: 4, right: 4, width: 28, height: 28, borderRadius: "50%", backgroundColor: "rgba(239, 68, 68, 0.9)", color: "white", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, zIndex: 5 };

const lightboxOverlayStyle: React.CSSProperties = { position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.85)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, cursor: "zoom-out" };
const lightboxContentStyle: React.CSSProperties = { position: "relative", maxWidth: "90vw", maxHeight: "90vh", display: "flex", alignItems: "center", justifyContent: "center" };
const lightboxCloseStyle: React.CSSProperties = { position: "absolute", top: 20, right: 30, fontSize: 40, color: "white", border: "none", background: "none", cursor: "pointer", zIndex: 10000 };
