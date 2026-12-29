import { Metadata, ResolvingMetadata } from "next";
import dynamic from "next/dynamic";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { guestContentForEntitlement, invitationExpired } from "@/lib/trial";
import { getSharedSupabaseClient } from "@/lib/server-auth";
import TrialGuestShell from "./TrialGuestShell";
import GuestShell from "./GuestShell";
import {
  guestTemplateDecision,
  parseBrandingSnapshot,
  planKeyForInvitation,
} from "@/lib/entitlements";
import type { InvitationData } from "@/lib/invitation-data";
import {
  assetsBaseUrl,
  mediaBackendFromEnv,
  rewriteMediaUrl,
  rewriteMediaUrlsDeep,
} from "@/lib/media-url";
import { isTemplateId } from "@/lib/templates";
import { notFound, redirect } from "next/navigation";
import "@/lib/template-fonts";

// Only the template named in the URL is loaded for a guest; importing all
// of them statically would ship every template in one bundle. The valid
// IDs come from the template registry (lib/templates.ts): legacy v1/v4
// plus semantic IDs for new templates.
const TemplateV1 = dynamic(() => import("@/components/TemplateV1"));
const TemplateV4 = dynamic(() => import("@/components/TemplateV4"));
const TemplateEditorialGading = dynamic(() => import("@/components/TemplateEditorialGading"));
const TemplateMonogramSakinah = dynamic(() => import("@/components/TemplateMonogramSakinah"));
const TemplateSoganKeraton = dynamic(() => import("@/components/templates/AdatTemplates").then((m) => m.TemplateSoganKeraton));
const TemplatePrianganTeduh = dynamic(() => import("@/components/templates/AdatTemplates").then((m) => m.TemplatePrianganTeduh));
const TemplateSongketMinang = dynamic(() => import("@/components/templates/AdatTemplates").then((m) => m.TemplateSongketMinang));
const TemplateKambojaBali = dynamic(() => import("@/components/templates/AdatTemplates").then((m) => m.TemplateKambojaBali));
const TemplateUlosDanau = dynamic(() => import("@/components/templates/AdatTemplates").then((m) => m.TemplateUlosDanau));
const TemplatePucukMelayu = dynamic(() => import("@/components/templates/AdatTemplates").then((m) => m.TemplatePucukMelayu));
const TemplateMihrabZamrud = dynamic(() => import("@/components/templates/BatchTemplates").then((m) => m.TemplateMihrabZamrud));
const TemplateHongEmas = dynamic(() => import("@/components/templates/BatchTemplates").then((m) => m.TemplateHongEmas));
const TemplateSuratSepia = dynamic(() => import("@/components/templates/BatchTemplates").then((m) => m.TemplateSuratSepia));
const TemplateKapelPutih = dynamic(() => import("@/components/templates/BatchTemplates").then((m) => m.TemplateKapelPutih));
const TemplateAnginSamudra = dynamic(() => import("@/components/templates/BatchTemplates").then((m) => m.TemplateAnginSamudra));
const TemplateIlustrasiBerdua = dynamic(() => import("@/components/templates/BatchTemplates").then((m) => m.TemplateIlustrasiBerdua));
const TemplateTamanSage = dynamic(() => import("@/components/templates/FinalTemplates").then((m) => m.TemplateTamanSage));
const TemplateNoirSinematik = dynamic(() => import("@/components/templates/FinalTemplates").then((m) => m.TemplateNoirSinematik));
const TemplateBeludruBurgundy = dynamic(() => import("@/components/templates/FinalTemplates").then((m) => m.TemplateBeludruBurgundy));
const TemplatePastelSeoul = dynamic(() => import("@/components/templates/FinalTemplates").then((m) => m.TemplatePastelSeoul));
const TemplateTamanKaca = dynamic(() => import("@/components/templates/FinalTemplates").then((m) => m.TemplateTamanKaca));
const TemplateTerakotaRustic = dynamic(() => import("@/components/templates/FinalTemplates").then((m) => m.TemplateTerakotaRustic));
const TemplateLengkungKrem = dynamic(() => import("@/components/templates/SinematikTemplates").then((m) => m.TemplateLengkungKrem));
const TemplateKelabuBokeh = dynamic(() => import("@/components/templates/SinematikTemplates").then((m) => m.TemplateKelabuBokeh));
const TemplateAtelierZaitun = dynamic(() => import("@/components/templates/SinematikTemplates").then((m) => m.TemplateAtelierZaitun));
const TemplateGaleriMonokrom = dynamic(() => import("@/components/templates/SinematikTemplates").then((m) => m.TemplateGaleriMonokrom));
const TemplatePanggungNoir = dynamic(() => import("@/components/templates/SinematikTemplates").then((m) => m.TemplatePanggungNoir));

// generateMetadata and the page share one query per request instead of
// fetching the same invitation twice. Only the content column is needed.
type InvitationRow = {
  content: InvitationData | null;
  template_version?: string | null;
  is_active?: boolean;
  entitlement_type?: string | null;
  package_code?: string | null;
  expires_at?: string | null;
  guest_submissions_enabled?: boolean | null;
  deleted_at?: string | null;
};

/**
 * Baca undangan di server. Service role dipakai bila tersedia agar
 * halaman bisa membedakan kedaluwarsa (halaman sopan) dari tidak ada,
 * sementara RLS anon tetap menutup undangan kedaluwarsa dari query
 * langsung. Tanpa service key (preview), jatuh ke client anon lama.
 */
class InvitationQueryError extends Error {
  dbError: { code?: string; message: string };
  constructor(dbError: { code?: string; message: string }) {
    super(dbError.message);
    this.dbError = dbError;
  }
}

async function fetchInvitationFromDb(slug: string): Promise<InvitationRow | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const client = getSharedSupabaseClient(
    url || "https://placeholder.supabase.co",
    serviceKey || anonKey || "placeholder-anon-key"
  );
  let result: {
    data: unknown;
    error: { code?: string; message: string } | null;
  } = await client
    .from("invitations")
    .select(
      "content, template_version, is_active, entitlement_type, package_code, expires_at, guest_submissions_enabled, deleted_at"
    )
    .eq("slug", slug)
    .maybeSingle();
  if (
    result.error &&
    (result.error.code === "42703" ||
      result.error.code === "PGRST204" ||
      /(entitlement_type|package_code|expires_at|guest_submissions_enabled|deleted_at|is_active)/.test(
        result.error.message || ""
      ))
  ) {
    result = await client
      .from("invitations")
      .select("content")
      .eq("slug", slug)
      .maybeSingle();
  }
  if (result.error) {
    throw new InvitationQueryError(result.error);
  }
  return (result.data as InvitationRow | null) ?? null;
}

const getCachedInvitationBySlug = (slug: string) =>
  unstable_cache(
    async () => fetchInvitationFromDb(slug),
    ["public-invitation-by-slug", slug],
    { revalidate: 60, tags: ["invitations", `invitation:${slug}`] }
  )();

const getInvitation = cache(
  async (
    slug: string
  ): Promise<{ data: InvitationRow | null; error: { code?: string; message: string } | null }> => {
    try {
      const data = await getCachedInvitationBySlug(slug);
      return { data, error: null };
    } catch (err) {
      if (err instanceof InvitationQueryError) {
        return { data: null, error: err.dbError };
      }
      const message = err instanceof Error ? err.message : "Database lookup failed";
      return { data: null, error: { message } };
    }
  }
);

type Props = {
  params: Promise<{ slug: string; template: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

// --- Dynamic Metadata Generation ---
export async function generateMetadata(
  { params }: Props,
  parent: ResolvingMetadata
): Promise<Metadata> {
  const { slug } = await params;

  // Fetch data for metadata. maybeSingle(): a missing/inactive row is
  // data=null without an error, while a failed query (wrong API key,
  // RLS, network) comes back as an error and must not look like a 404.
  const { data: inv, error } = await getInvitation(slug);

  if (error) {
    console.error(
      `[invitation] metadata lookup failed slug=${slug} code=${error.code ?? "unknown"} message=${error.message}`
    );
    return { title: "Undangan Pernikahan Digital", robots: { index: false, follow: false } };
  }

  if (!inv || inv.is_active === false || inv.deleted_at) {
    return { title: "Undangan Tidak Ditemukan", robots: { index: false, follow: false } };
  }
  if (invitationExpired(inv.expires_at)) {
    return { title: "Undangan Sudah Tidak Aktif", robots: { index: false, follow: false } };
  }

  const content = inv.content || ({} as InvitationData);
  const bride = content.couple?.bride?.shortName || "Bride";
  const groom = content.couple?.groom?.shortName || "Groom";
  const title = `The Wedding of ${bride} & ${groom}`;
  const description = content.event?.displayDate || "Undangan Pernikahan Digital";
  
  // Use dedicated ogImage, otherwise fallback to opening photo or bride photo
  const ogImage = rewriteMediaUrl(
    content.media?.ogImage || content.media?.openingPhoto || content.couple?.bride?.photo || "/preview (1).jpg",
    mediaBackendFromEnv(),
    assetsBaseUrl()
  );

  return {
    title,
    description,
    // Undangan pribadi: privasi bergantung kerahasiaan slug, jangan
    // diindeks mesin pencari. Pratinjau tautan (OG/Twitter) tetap jalan.
    robots: { index: false, follow: false },
    openGraph: {
      title,
      description,
      images: [ogImage],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function InvitationPage({
  params,
  searchParams,
}: Props) {
  const { slug, template } = await params;

  // 1. Fetch data dari Supabase (anon/publishable client; RLS only
  // exposes active invitations, so an inactive slug reads as missing).
  // maybeSingle() separates "no such invitation" (data=null, no error)
  // from a genuinely failed query (error set).
  // Unknown template is a real 404, decided before any database work.
  if (!isTemplateId(template)) {
    return notFound();
  }

  const { data: invitation, error } = await getInvitation(slug);

  // 2a. Query database gagal (API key salah, RLS, jaringan): jangan
  // menyamar jadi 404. Catat alasannya di log server dan tampilkan
  // halaman gangguan yang jelas ke tamu.
  if (error) {
    console.error(
      `[invitation] lookup failed slug=${slug} code=${error.code ?? "unknown"} message=${error.message}`
    );
    return (
      <div style={{ padding: "50px", textAlign: "center", fontFamily: "sans-serif" }}>
        <h1>Undangan Sedang Tidak Dapat Dimuat</h1>
        <p>Terjadi gangguan saat mengambil data undangan. Silakan coba lagi beberapa saat lagi.</p>
      </div>
    );
  }

  // 2b. Undangan memang tidak ada, nonaktif, atau terhapus: 404 sah.
  if (!invitation || invitation.is_active === false || invitation.deleted_at) {
    return notFound();
  }

  // 2c. Masa aktif habis (trial 7 hari / paket berakhir): halaman
  // kedaluwarsa yang sopan, konten tidak dikirim ke tamu. Pemilik
  // tetap bisa preview/edit dari admin dan upgrade menghidupkan lagi.
  if (invitationExpired(invitation.expires_at)) {
    return (
      <div
        style={{
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          padding: 24,
          fontFamily: "sans-serif",
          textAlign: "center",
          background: "#f8fafc",
          color: "#1e293b",
        }}
      >
        <div style={{ maxWidth: 420 }}>
          <h1 style={{ fontSize: 24, marginBottom: 12 }}>
            Undangan Sudah Tidak Aktif
          </h1>
          <p style={{ lineHeight: 1.6, color: "#475569" }}>
            Masa aktif undangan ini telah berakhir. Silakan hubungi pasangan
            atau penyelenggara acara untuk tautan undangan terbaru.
          </p>
        </div>
      </div>
    );
  }

  // Tier template (Batch 2): template tersimpan selalu boleh tampil
  // (grandfather undangan lama). Segmen URL template lain hanya
  // dirender bila tier-nya sesuai hak paket undangan; selain itu
  // tamu diarahkan ke template tersimpan, parameter nama tamu utuh.
  const plan = planKeyForInvitation(
    invitation.entitlement_type,
    invitation.package_code
  );
  const decision = guestTemplateDecision(
    plan,
    invitation.template_version,
    template
  );
  if (decision.redirect) {
    const query = new URLSearchParams();
    const incoming = searchParams ? await searchParams : {};
    for (const [key, value] of Object.entries(incoming)) {
      if (typeof value === "string") query.set(key, value);
    }
    const suffix = query.toString() ? `?${query.toString()}` : "";
    redirect(`/${slug}/${decision.render}${suffix}`);
  }

  const isTrial = invitation.entitlement_type === "trial";
  // Rewrite URL media lama ke assets.ulemika.id hanya saat flag r2;
  // data tersimpan tidak diubah, rollback cukup membalik flag.
  const guestContent = rewriteMediaUrlsDeep(
    guestContentForEntitlement(
      (invitation.content || {}) as unknown as Record<string, unknown>,
      invitation.entitlement_type,
      invitation.package_code
    ) as unknown as InvitationData,
    mediaBackendFromEnv(),
    assetsBaseUrl()
  );


  // 3. Render template berdasarkan parameter [template] di URL.
  // Undangan trial dibungkus TrialGuestShell: tanda trial, nama tamu
  // opening disembunyikan, form RSVP/ucapan tidak bisa dikirim.
  const element = renderTemplate(decision.render, guestContent, slug);
  if (!element) return notFound();
  // Watermark/branding di shell route, bukan komponen template:
  // V1/V4 utuh, cover tetap terkunci sampai Buka Undangan.
  const branding = parseBrandingSnapshot(
    (guestContent as unknown as Record<string, unknown>).brandingSnapshot,
    plan
  );
  // Preload selektif (Lighthouse tahap 2): hanya font display lokal
  // tema yang dibuka, bukan semua keluarga template.
  const localFontPreload =
    decision.render === "v1"
      ? "/Collina-Regular.otf"
      : decision.render === "v4"
        ? "/FontsFree-Net-Dream-Avenue.ttf"
        : null;
  const shelled = (
    <GuestShell plan={plan} branding={branding}>
      {localFontPreload ? (
        <link rel="preload" href={localFontPreload} as="font" crossOrigin="anonymous" />
      ) : null}
      {element}
    </GuestShell>
  );
  return isTrial ? <TrialGuestShell>{shelled}</TrialGuestShell> : shelled;
}

function renderTemplate(template: string, data: InvitationData, slug: string) {
  switch (template) {
    case "v1":
      return <TemplateV1 data={data} slug={slug} />;
    case "v4":
      return <TemplateV4 data={data} slug={slug} />;
    case "editorial-gading":
      return <TemplateEditorialGading data={data} slug={slug} />;
    case "monogram-sakinah":
      return <TemplateMonogramSakinah data={data} slug={slug} />;
    case "sogan-keraton":
      return <TemplateSoganKeraton data={data} slug={slug} />;
    case "priangan-teduh":
      return <TemplatePrianganTeduh data={data} slug={slug} />;
    case "songket-minang":
      return <TemplateSongketMinang data={data} slug={slug} />;
    case "kamboja-bali":
      return <TemplateKambojaBali data={data} slug={slug} />;
    case "ulos-danau":
      return <TemplateUlosDanau data={data} slug={slug} />;
    case "pucuk-melayu":
      return <TemplatePucukMelayu data={data} slug={slug} />;
    case "mihrab-zamrud":
      return <TemplateMihrabZamrud data={data} slug={slug} />;
    case "hong-emas":
      return <TemplateHongEmas data={data} slug={slug} />;
    case "surat-sepia":
      return <TemplateSuratSepia data={data} slug={slug} />;
    case "kapel-putih":
      return <TemplateKapelPutih data={data} slug={slug} />;
    case "angin-samudra":
      return <TemplateAnginSamudra data={data} slug={slug} />;
    case "ilustrasi-berdua":
      return <TemplateIlustrasiBerdua data={data} slug={slug} />;
    case "taman-sage":
      return <TemplateTamanSage data={data} slug={slug} />;
    case "noir-sinematik":
      return <TemplateNoirSinematik data={data} slug={slug} />;
    case "beludru-burgundy":
      return <TemplateBeludruBurgundy data={data} slug={slug} />;
    case "pastel-seoul":
      return <TemplatePastelSeoul data={data} slug={slug} />;
    case "taman-kaca":
      return <TemplateTamanKaca data={data} slug={slug} />;
    case "terakota-rustic":
      return <TemplateTerakotaRustic data={data} slug={slug} />;
    case "lengkung-krem":
      return <TemplateLengkungKrem data={data} slug={slug} />;
    case "kelabu-bokeh":
      return <TemplateKelabuBokeh data={data} slug={slug} />;
    case "atelier-zaitun":
      return <TemplateAtelierZaitun data={data} slug={slug} />;
    case "galeri-monokrom":
      return <TemplateGaleriMonokrom data={data} slug={slug} />;
    case "panggung-noir":
      return <TemplatePanggungNoir data={data} slug={slug} />;
    default:
      return null;
  }
}
