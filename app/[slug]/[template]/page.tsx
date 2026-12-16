import { Metadata, ResolvingMetadata } from "next";
import dynamic from "next/dynamic";
import { cache } from "react";
import { supabase } from "@/lib/supabase";
import type { InvitationData } from "@/lib/invitation-data";
import { isTemplateId } from "@/lib/templates";
import { notFound } from "next/navigation";

// Only the template named in the URL is loaded for a guest; importing all
// of them statically would ship every template in one bundle. The valid
// IDs come from the template registry (lib/templates.ts): legacy v1–v4
// plus semantic IDs for new templates.
const TemplateV1 = dynamic(() => import("@/components/TemplateV1"));
const TemplateV2 = dynamic(() => import("@/components/TemplateV2"));
const TemplateV3 = dynamic(() => import("@/components/TemplateV3"));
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

// generateMetadata and the page share one query per request instead of
// fetching the same invitation twice. Only the content column is needed.
const getInvitation = cache(async (slug: string) => {
  return supabase
    .from("invitations")
    .select("content")
    .eq("slug", slug)
    .maybeSingle();
});

type Props = {
  params: Promise<{ slug: string; template: string }>;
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
    return { title: "Undangan Pernikahan Digital" };
  }

  if (!inv) return { title: "Undangan Tidak Ditemukan" };

  const content = inv.content || {};
  const bride = content.couple?.bride?.shortName || "Bride";
  const groom = content.couple?.groom?.shortName || "Groom";
  const title = `The Wedding of ${bride} & ${groom}`;
  const description = content.event?.displayDate || "Undangan Pernikahan Digital";
  
  // Use dedicated ogImage, otherwise fallback to opening photo or bride photo
  const ogImage = content.media?.ogImage || content.media?.openingPhoto || content.couple?.bride?.photo || "/preview (1).jpg";

  return {
    title,
    description,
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

  // 2b. Undangan memang tidak ada atau tidak aktif: 404 yang sah.
  if (!invitation) {
    return notFound();
  }

  // 3. Render template berdasarkan parameter [template] di URL
  switch (template) {
    case "v1":
      return <TemplateV1 data={invitation.content as InvitationData} slug={slug} />;
    case "v2":
      return <TemplateV2 data={invitation.content as InvitationData} slug={slug} />;
    case "v3":
      return <TemplateV3 data={invitation.content as InvitationData} slug={slug} />;
    case "v4":
      return <TemplateV4 data={invitation.content as InvitationData} slug={slug} />;
    case "editorial-gading":
      return <TemplateEditorialGading data={invitation.content as InvitationData} slug={slug} />;
    case "monogram-sakinah":
      return <TemplateMonogramSakinah data={invitation.content as InvitationData} slug={slug} />;
    case "sogan-keraton":
      return <TemplateSoganKeraton data={invitation.content as InvitationData} slug={slug} />;
    case "priangan-teduh":
      return <TemplatePrianganTeduh data={invitation.content as InvitationData} slug={slug} />;
    case "songket-minang":
      return <TemplateSongketMinang data={invitation.content as InvitationData} slug={slug} />;
    case "kamboja-bali":
      return <TemplateKambojaBali data={invitation.content as InvitationData} slug={slug} />;
    case "ulos-danau":
      return <TemplateUlosDanau data={invitation.content as InvitationData} slug={slug} />;
    case "pucuk-melayu":
      return <TemplatePucukMelayu data={invitation.content as InvitationData} slug={slug} />;
    case "mihrab-zamrud":
      return <TemplateMihrabZamrud data={invitation.content as InvitationData} slug={slug} />;
    case "hong-emas":
      return <TemplateHongEmas data={invitation.content as InvitationData} slug={slug} />;
    case "surat-sepia":
      return <TemplateSuratSepia data={invitation.content as InvitationData} slug={slug} />;
    case "kapel-putih":
      return <TemplateKapelPutih data={invitation.content as InvitationData} slug={slug} />;
    case "angin-samudra":
      return <TemplateAnginSamudra data={invitation.content as InvitationData} slug={slug} />;
    case "ilustrasi-berdua":
      return <TemplateIlustrasiBerdua data={invitation.content as InvitationData} slug={slug} />;
    case "taman-sage":
      return <TemplateTamanSage data={invitation.content as InvitationData} slug={slug} />;
    case "noir-sinematik":
      return <TemplateNoirSinematik data={invitation.content as InvitationData} slug={slug} />;
    case "beludru-burgundy":
      return <TemplateBeludruBurgundy data={invitation.content as InvitationData} slug={slug} />;
    case "pastel-seoul":
      return <TemplatePastelSeoul data={invitation.content as InvitationData} slug={slug} />;
    case "taman-kaca":
      return <TemplateTamanKaca data={invitation.content as InvitationData} slug={slug} />;
    case "terakota-rustic":
      return <TemplateTerakotaRustic data={invitation.content as InvitationData} slug={slug} />;
    default:
      return notFound();
  }
}

