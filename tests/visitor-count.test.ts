import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  normalizeInquiryPayload,
  shouldCountVisitor,
} from "../lib/website-inquiry.ts";

function read(path: string): string {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

test("pengunjung: page_view hanya dari halaman publik, tanpa target", () => {
  assert.deepEqual(
    normalizeInquiryPayload({
      eventType: "page_view",
      sourcePath: "/katalog?utm_source=instagram",
      targetKey: "tidak-boleh-ikut",
      utmSource: "Instagram",
    }),
    {
      eventType: "page_view",
      sourcePath: "/katalog",
      targetKey: "",
      utmSource: "instagram",
    }
  );
  assert.equal(
    normalizeInquiryPayload({ eventType: "page_view", sourcePath: "/demo/v1" })?.sourcePath,
    "/demo/v1"
  );
  // Undangan live customer, portal, admin, dashboard tidak pernah dihitung.
  for (const path of ["/raymond-lusi/v4", "/fizah-hanif", "/tamu", "/admin/inquiry", "/dashboard"]) {
    assert.equal(
      normalizeInquiryPayload({ eventType: "page_view", sourcePath: path }),
      null,
      path
    );
  }
});

test("pengunjung: satu sesi browser, hormati Do Not Track dan GPC", () => {
  assert.equal(shouldCountVisitor({ pathname: "/", alreadyCounted: false }), true);
  assert.equal(shouldCountVisitor({ pathname: "/harga", alreadyCounted: true }), false);
  assert.equal(
    shouldCountVisitor({ pathname: "/", alreadyCounted: false, doNotTrack: "1" }),
    false
  );
  assert.equal(
    shouldCountVisitor({ pathname: "/", alreadyCounted: false, globalPrivacyControl: true }),
    false
  );
  assert.equal(
    shouldCountVisitor({ pathname: "/raymond-lusi/v4", alreadyCounted: false }),
    false
  );

  const lib = read("lib/website-inquiry.ts");
  assert.match(lib, /sessionStorage\.setItem\(VISITOR_SESSION_KEY, "1"\)/);
  assert.doesNotMatch(lib, /document\.cookie|localStorage/);

  const counter = read("app/VisitorCounter.tsx");
  assert.match(counter, /requestIdleCallback/);
  assert.match(read("app/layout.tsx"), /<VisitorCounter \/>/);
});

test("pengunjung: bot/pratinjau tautan tidak dihitung, SQL dan admin siap", () => {
  const metrics = read("app/api/metrics/inquiry/route.ts");
  assert.match(metrics, /facebookexternalhit/);
  assert.match(metrics, /event\.eventType === "page_view"/);

  const sql = read("supabase/website_visitor_sessions.sql");
  assert.match(sql, /'page_view', 'demo_click', 'package_click', 'whatsapp_click'/);
  assert.match(read("supabase/stage9_cms_revisions_and_inquiry.sql"), /'page_view'/);

  const api = read("app/api/admin/website-inquiry/route.ts");
  assert.match(api, /visitors \+= hits/);
  assert.match(api, /row\.event_type !== "page_view"/);

  const page = read("app/admin/inquiry/page.tsx");
  assert.match(page, /label: "Pengunjung"/);
  assert.match(page, /Sesi kunjungan · tanpa cookie/);
  assert.match(page, />Pengunjung<\/th>/);
});
