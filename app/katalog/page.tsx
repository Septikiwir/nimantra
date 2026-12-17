import type { Metadata } from "next";
import Link from "next/link";
import CatalogGrid from "../CatalogGrid";
import styles from "../page.module.css";
import { supabase } from "@/lib/supabase";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
  type LandingContent,
} from "@/lib/landing-content";

// Halaman khusus katalog: semua template dengan chip filter kategori
// yang sama seperti landing. Isi mengikuti CMS landing yang sama,
// jadi nama/demo/WhatsApp tidak pernah berbeda antara dua halaman.
export const revalidate = 60;

export const metadata: Metadata = {
  title: "Katalog Template — Nimantra",
  description:
    "Semua template undangan pernikahan digital Nimantra. Saring per kategori, lihat pratinjau langsungnya, dan buka demonya.",
};

const ENV_WHATSAPP = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/[^0-9]/g, "");

async function loadLandingContent(): Promise<LandingContent> {
  try {
    const { data, error } = await supabase
      .from("landing_content")
      .select("content")
      .eq("id", "main")
      .maybeSingle();
    if (error || !data) return DEFAULT_LANDING_CONTENT;
    return normalizeLandingContent(data.content);
  } catch {
    return DEFAULT_LANDING_CONTENT;
  }
}

export default async function KatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ kategori?: string }>;
}) {
  const [content, params] = await Promise.all([loadLandingContent(), searchParams]);
  const whatsapp = content.contact.whatsapp || ENV_WHATSAPP;

  return (
    <div className={styles.root}>
      <main>
        <section className={styles.section} style={{ paddingTop: 0 }}>
          <div className={styles.container}>
            <div className={styles.catalogPageHead}>
              <Link href="/" className={styles.catalogPageBack}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M19 12H5M12 19l-7-7 7-7" />
                </svg>
                Kembali ke beranda
              </Link>
              <p className={styles.eyebrow}>Katalog</p>
              <h1 className={styles.sectionTitle}>Semua {content.templates.length} template Nimantra.</h1>
              <p className={styles.sectionSub}>
                Saring per kategori untuk menemukan gaya yang cocok. Setiap kartu menampilkan
                pratinjau langsung template aslinya — statis, tanpa bisa mengisi RSVP atau ucapan.
              </p>
            </div>
            <CatalogGrid
              templates={content.templates}
              whatsapp={whatsapp}
              initialCategory={params.kategori}
            />
          </div>
        </section>
      </main>
    </div>
  );
}
