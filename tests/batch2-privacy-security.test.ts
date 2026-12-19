import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { csvCell } from "../lib/csv.ts";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("CSV tamu menetralkan formula dari nama/pesan publik", () => {
  assert.equal(csvCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
  assert.equal(csvCell("+62"), `"'+62"`);
  assert.equal(csvCell("-2+3"), `"'-2+3"`);
  assert.equal(csvCell("@SUM(A1)"), `"'@SUM(A1)"`);
  assert.equal(csvCell(" =cmd"), `"' =cmd"`);
  assert.equal(csvCell("\t=cmd"), `"'\t=cmd"`);
  assert.equal(csvCell('Nama "Kutip"'), '"Nama ""Kutip"""');
  assert.equal(csvCell("Selamat ya"), '"Selamat ya"');
  assert.equal(csvCell(null), '""');
});

test("V1-V4 membaca ucapan/RSVP lewat server, bukan anon key", () => {
  for (const v of ["TemplateV1", "TemplateV2", "TemplateV3", "TemplateV4"]) {
    const source = read(`components/${v}.tsx`);
    assert.ok(source.includes("fetchGuestWishes(slug)"), v);
    assert.ok(!source.includes('from("wishes")'), v);
    assert.ok(!source.includes('from("rsvp")'), v);
    assert.ok(!source.includes("@/lib/supabase"), v);
  }
});

test("SQL Batch 2 mencabut akses anon rsvp/wishes", () => {
  const sql = read("supabase/batch2_privacy_security.sql");
  assert.ok(sql.includes("revoke all on public.rsvp from public, anon, authenticated"));
  assert.ok(sql.includes("revoke all on public.wishes from public, anon, authenticated"));
  assert.ok(!sql.includes("grant select"));
  const hardening = read("supabase/isolation_hardening.sql");
  assert.ok(!hardening.includes("grant select on public.rsvp"));
  assert.ok(!hardening.includes("guest read rsvp"));
});

test("undangan tim mereservasi seat sebelum membuat akun Auth", () => {
  const route = read("app/api/account/team/route.ts");
  const rpcAt = route.indexOf('rpc("invite_team_member"');
  const authAt = route.indexOf("inviteUserByEmail");
  assert.ok(rpcAt > 0 && authAt > rpcAt);
  assert.ok(route.includes("releaseReservation"));
  assert.ok(route.includes("deleteUser(accountId)"));
});

test("header CSP report-only, anti-framing sensitif, noindex undangan", () => {
  const config = read("next.config.ts");
  assert.ok(config.includes("Content-Security-Policy-Report-Only"));
  assert.ok(config.includes("frame-ancestors 'none'"));
  assert.ok(config.includes('"/admin/:path*"'));
  const page = read("app/[slug]/[template]/page.tsx");
  assert.ok(page.includes("robots: { index: false, follow: false }"));
});
