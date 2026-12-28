import { NextResponse } from "next/server";
import { loadLandingContent } from "@/lib/landing-server";
import { normalizeGoogleAnalyticsId } from "@/lib/google-analytics";

/**
 * Konfigurasi analitik publik: hanya Measurement ID GA4 dari CMS.
 * ID ini memang tampil di HTML situs mana pun yang memasang GA,
 * jadi bukan rahasia. Kosong berarti tag tidak dimuat.
 */
export async function GET() {
  const content = await loadLandingContent();
  return NextResponse.json(
    {
      googleAnalyticsId: normalizeGoogleAnalyticsId(
        content.contact.googleAnalyticsId
      ),
    },
    {
      headers: {
        "Cache-Control": "public, max-age=60, s-maxage=60",
      },
    }
  );
}
