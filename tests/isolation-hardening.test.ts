import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string) {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

test("slug sistem dan legacy tidak bisa diklaim undangan pengguna", () => {
  const auth = read("lib/server-auth.ts");
  for (const slug of ["fizah-hanif", "admin", "dashboard", "login", "api"]) {
    assert.match(auth, new RegExp(`"${slug}"`), slug);
  }
  assert.match(auth, /RESERVED_SLUGS\.has\(slug\)/);
  assert.match(auth, /slug tersebut dicadangkan sistem/);
});

test("tidak ada fallback legacy yang menjadikan login mana pun admin utama", () => {
  const auth = read("lib/server-auth.ts");
  assert.equal(auth.includes("legacySuperAdmin"), false);
  assert.equal(auth.includes("hasSuperAdmin"), false);
  const provision = read("app/api/account/provision/route.ts");
  assert.equal(provision.includes('role: "super_admin"'), false);
});

test("notifikasi staf vendor tidak membaca notifikasi pemilik", () => {
  const route = read("app/api/account/notifications/route.ts");
  assert.match(route, /workspace\.impersonation\s*\?\s*workspace\.ownerId\s*:\s*auth\.userId/);
  assert.equal(route.includes('.eq("account_id", workspace.ownerId)'), false);
});

test("seat tim diperiksa sebelum akun Auth undangan dibuat", () => {
  const route = read("app/api/account/team/route.ts");
  const seatCheck = route.indexOf('rpc("invite_team_member"');
  const invite = route.indexOf("inviteUserByEmail");
  assert.ok(seatCheck > 0 && invite > seatCheck);
  assert.match(route, /enforceRateLimits\(/);
});

test("operator tidak menghapus media dan impersonasi tidak membaca leads/legacy", () => {
  const upload = read("app/api/upload/route.ts");
  assert.match(upload, /isOperator\(auth\.account\)[\s\S]*?tidak boleh menghapus media/);
  const auth = read("lib/server-auth.ts");
  const internal = auth.slice(auth.indexOf("requireInternalStaff"));
  assert.match(internal, /hasImpersonationHeader\(request\)/);
  const guests = read("app/api/admin/guests/route.ts");
  assert.match(guests, /hasImpersonationHeader\(request\) \|\| !isInternalStaff/);
});

test("ganti slug memeriksa konflik dan memindahkan RSVP/ucapan", () => {
  const route = read("app/api/invitations/[id]/route.ts");
  assert.match(route, /Slug sudah dipakai/);
  assert.match(route, /for \(const table of \["rsvp", "wishes"\]/);
  assert.match(route, /invitation_slug: value\.slug/);
});

test("SQL pengerasan mencabut anon invitations dan membatasi rsvp/wishes", () => {
  const sql = read("supabase/isolation_hardening.sql");
  assert.match(sql, /revoke all on public\.invitations from public, anon, authenticated/);
  assert.match(sql, /revoke all on public\.rsvp from public, anon, authenticated/);
  assert.match(sql, /revoke all on public\.wishes from public, anon, authenticated/);
  assert.equal(sql.includes("guest read wishes of open invitation"), false);
  assert.match(sql, /invitations_slug_unique_idx/);
  assert.match(sql, /v_role is null or v_role not in \('admin', 'editor'\)/);
  const trial = read("supabase/trial_enforcement.sql");
  assert.equal(
    trial.includes('create policy "public can read active unexpired invitations"'),
    false
  );
});

test("ucapan tamu dibaca lewat server, bukan query anon engine/fizah", () => {
  const engine = read("components/templates/InvitationEngine.tsx");
  assert.equal(engine.includes('from("wishes")'), false);
  assert.match(engine, /fetchGuestWishes\(slug\)/);
  const fizah = read("app/fizah-hanif/page.tsx");
  assert.equal(fizah.includes('from("wishes")'), false);
  assert.equal(fizah.includes('from("rsvp")'), false);
});
