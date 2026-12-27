import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  getReligionPreset,
  isReligionKey,
  RELIGIOUS_PRESETS,
  resolveInvitationCopy,
  type ReligionKey,
} from "../lib/religious-presets.ts";
import { withInvitationDefaults } from "../lib/event-date.ts";
import {
  DEFAULT_SHARE_TEMPLATE,
  defaultShareTemplateForReligion,
  renderShareMessage,
  sharePresetOptions,
} from "../lib/share.ts";

const SIX_OFFICIAL_RELIGIONS: ReligionKey[] = [
  "islam",
  "kristen",
  "katolik",
  "hindu",
  "buddha",
  "khonghucu",
];

test("pustaka mencakup seluruh 6 agama resmi Indonesia + universal dengan ayat lengkap", () => {
  const keys = RELIGIOUS_PRESETS.map((r) => r.key);
  for (const key of SIX_OFFICIAL_RELIGIONS) {
    assert.ok(keys.includes(key), `agama ${key} tidak ada`);
  }
  assert.ok(keys.includes("universal"));

  for (const preset of RELIGIOUS_PRESETS) {
    assert.equal(isReligionKey(preset.key), true);
    assert.ok(preset.greeting.trim().length > 0, `${preset.key} greeting kosong`);
    assert.ok(preset.closingGreeting.trim().length > 0, `${preset.key} closing kosong`);
    assert.ok(preset.intro.trim().length > 0, `${preset.key} intro kosong`);
    assert.ok(preset.ceremonyTitle.trim().length > 0, `${preset.key} ceremonyTitle kosong`);
    assert.ok(preset.receptionTitle.trim().length > 0, `${preset.key} receptionTitle kosong`);
    assert.ok(preset.panelEyebrow.trim().length > 0, `${preset.key} panelEyebrow kosong`);
    assert.ok(preset.quotes.length >= 2, `${preset.key} minimal 2 kutipan`);
    for (const q of preset.quotes) {
      assert.ok(q.ref.trim().length > 0, `${preset.key} quote.ref kosong`);
      assert.ok(q.text.trim().length > 10, `${preset.key} quote.text terlalu pendek`);
    }
  }
});

test("resolveInvitationCopy memilih salam, kutipan, dan judul acara non-Islam tanpa bocor Ar-Rum / Assalamu'alaikum", () => {
  const nonMuslim: ReligionKey[] = [
    "kristen",
    "katolik",
    "hindu",
    "buddha",
    "khonghucu",
    "universal",
  ];
  for (const rel of nonMuslim) {
    const preset = getReligionPreset(rel);
    assert.ok(preset);
    const resolved = resolveInvitationCopy(
      { media: { religion: rel }, event: {} },
      {
        coverEyebrow: "Walimatul 'Urs",
        eventTitles: ["Akad Nikah", "Resepsi"],
        greeting: "Assalamu'alaikum Warahmatullahi Wabarakatuh",
      }
    );
    assert.equal(resolved.religion, rel);
    assert.equal(resolved.greeting, preset.greeting);
    assert.equal(resolved.intro, preset.intro);
    assert.equal(resolved.quoteText, preset.quotes[0].text);
    assert.equal(resolved.quoteRef, preset.quotes[0].ref);
    assert.deepEqual(resolved.eventTitles, [
      preset.ceremonyTitle,
      preset.receptionTitle,
    ]);
    assert.equal(resolved.panelKind, preset.panelEyebrow);
    assert.ok(!/Assalam|Ar-Rum|Allah SWT/i.test(resolved.greeting));
    assert.ok(!/QS\.\s*Ar-Rum/i.test(resolved.quoteRef));
    assert.notEqual(resolved.eventTitles[0], "Akad Nikah");
  }
});

test("resolveInvitationCopy menjaga prioritas teks manual operator & mempertahankan kompatibilitas data lama", () => {
  // Manual selalu menang
  const custom = resolveInvitationCopy(
    {
      media: {
        religion: "kristen",
        greetingText: "Damai Sejahtera",
        introText: "Kami mengundang dengan sukacita.",
        quote: { text: "Kasih sejati tidak pernah gagal.", ref: "" },
      },
      event: {
        coverEyebrow: "Holy Matrimony",
        akad: { title: "Ibadah Pemberkatan" },
        resepsi: { title: "Perjamuan Kasih" },
      },
    },
    null
  );
  assert.equal(custom.greeting, "Damai Sejahtera");
  assert.equal(custom.intro, "Kami mengundang dengan sukacita.");
  assert.equal(custom.quoteText, "Kasih sejati tidak pernah gagal.");
  assert.equal(custom.quoteRef, "", "quote.ref tidak boleh otomatis menempel Ar-Rum saat teks manual");
  assert.equal(custom.panelKind, "Holy Matrimony");
  assert.deepEqual(custom.eventTitles, ["Ibadah Pemberkatan", "Perjamuan Kasih"]);

  // Tanpa religion: fallback tema tetap utuh (backward-compatible)
  const legacy = resolveInvitationCopy(
    { media: {}, event: {} },
    {
      coverEyebrow: "Pawiwahan",
      eventTitles: ["Pawiwahan", "Resepsi"],
      greeting: "Om Swastyastu",
      quote: "Kutipan tema",
      quoteRef: "Referensi tema",
    }
  );
  assert.equal(legacy.religion, null);
  assert.equal(legacy.greeting, "Om Swastyastu");
  assert.equal(legacy.panelKind, undefined);
  assert.deepEqual(legacy.eventTitles, ["Pawiwahan", "Resepsi"]);
});

test("withInvitationDefaults meneruskan religion, coverEyebrow, dan judul akad/resepsi tanpa menghilangkan data", () => {
  const defaulted = withInvitationDefaults({
    media: { religion: "katolik", greetingText: "Salam Damai" },
    event: {
      date: "2026-10-10",
      coverEyebrow: "Sakramen Perkawinan",
      akad: { title: "Misa Pemberkatan", time: "09.00 WIB" },
      resepsi: { title: "Resepsi Keluarga", time: "13.00 WIB" },
    },
  });
  assert.equal(defaulted.media.religion, "katolik");
  assert.equal(defaulted.event.coverEyebrow, "Sakramen Perkawinan");
  assert.equal(defaulted.event.akad.title, "Misa Pemberkatan");
  assert.equal(defaulted.event.resepsi.title, "Resepsi Keluarga");
});

test("defaultShareTemplateForReligion, sharePresetOptions & renderShareMessage menyesuaikan 6 agama", () => {
  assert.equal(defaultShareTemplateForReligion(null), DEFAULT_SHARE_TEMPLATE);
  for (const rel of ["kristen", "katolik", "hindu", "buddha", "khonghucu", "universal"]) {
    const tpl = defaultShareTemplateForReligion(rel);
    const preset = getReligionPreset(rel)!;
    assert.ok(tpl.includes(preset.greeting), `${rel} template share harus memuat salam`);
    assert.ok(
      tpl.includes("[tamu]") &&
        tpl.includes("[mempelai_1]") &&
        tpl.includes("[mempelai_2]") &&
        tpl.includes("[link]"),
      `${rel} template share wajib memakai variabel [tamu], [mempelai_1], [mempelai_2], [link]`
    );
    assert.ok(!/Assalam|Allah SWT/i.test(tpl), `${rel} share default tidak boleh berisi frasa Islam`);
    const rendered = renderShareMessage("", {
      nama: "Budi",
      mempelai: "Maria & Yohanes",
      link: "https://ulemika.id/maria-yohanes/kapel-putih?to=Budi",
    }, rel);
    assert.ok(rendered.includes(preset.greeting));
    assert.ok(rendered.includes("Budi"));
    assert.ok(rendered.includes("Maria") && rendered.includes("Yohanes"));
    assert.ok(rendered.includes("https://ulemika.id/maria-yohanes/kapel-putih?to=Budi"));
  }

  // Kompatibilitas template lama {nama}/{mempelai}/{link} + override [mempelai_1]/[mempelai_2]
  const legacyRendered = renderShareMessage(
    "Halo {nama}, dari {mempelai} -> {link}",
    {
      nama: "Bram",
      mempelai: "Hanif & Fizah",
      mempelai1: "Hanif",
      mempelai2: "Fizah",
      link: "https://ulemika.id/hanif-fizah?to=Bram",
    }
  );
  assert.equal(
    legacyRendered,
    "Halo Bram, dari Hanif & Fizah -> https://ulemika.id/hanif-fizah?to=Bram"
  );

  // Daftar preset UI berisi Default, 6 agama, Formal, dan English dengan variabel lengkap
  const presets = sharePresetOptions("islam");
  assert.equal(presets.length, 9);
  for (const requiredKey of ["default", "islam", "kristen", "katolik", "hindu", "buddha", "khonghucu", "formal", "english"]) {
    const item = presets.find((p) => p.key === requiredKey);
    assert.ok(item, `Preset ${requiredKey} harus tersedia`);
    assert.ok(
      item.template.includes("[tamu]") &&
        item.template.includes("[mempelai_1]") &&
        item.template.includes("[mempelai_2]") &&
        item.template.includes("[link]"),
      `Preset ${requiredKey} wajib memuat seluruh chip variabel`
    );
  }
});

test("seluruh template (V1, V4, InvitationEngine, 20 Scene & Body), admin form, dan API share terhubung ke preset agama", () => {
  const v1 = readFileSync("components/TemplateV1.tsx", "utf8");
  const v4 = readFileSync("components/TemplateV4.tsx", "utf8");
  const engine = readFileSync("components/templates/InvitationEngine.tsx", "utf8");
  const newForm = readFileSync("app/admin/new/page.tsx", "utf8");
  const editForm = readFileSync("app/admin/edit/[slug]/page.tsx", "utf8");
  const shareApi = readFileSync("app/api/admin/share/route.ts", "utf8");
  const tamuShareApi = readFileSync("app/api/tamu/share/route.ts", "utf8");
  const serverShare = readFileSync("lib/server-share.ts", "utf8");
  const sharePanel = readFileSync("app/admin/guests/[slug]/SharePanel.tsx", "utf8");

  assert.ok(v1.includes("resolveInvitationCopy"), "TemplateV1 wajib memakai resolveInvitationCopy");
  assert.ok(v4.includes("resolveInvitationCopy"), "TemplateV4 wajib memakai resolveInvitationCopy");
  assert.ok(engine.includes("resolveInvitationCopy"), "InvitationEngine wajib memakai resolveInvitationCopy");
  assert.ok(!engine.includes("Bismillahirrahmanirrahim"), "hardcode Bismillah harus diganti dinamis");

  for (const form of [newForm, editForm]) {
    assert.ok(form.includes("ReligiousPresetPanel"), "form admin/dashboard wajib menampilkan pemilih 6 agama");
    assert.ok(form.includes("akadTitle") && form.includes("resepsiTitle"), "form wajib mendukung judul acara dinamis");
  }
  assert.ok(serverShare.includes("defaultShareTemplateForReligion"));
  assert.ok(shareApi.includes("loadInvitationShareState"));
  assert.ok(tamuShareApi.includes("loadInvitationShareState"));
  assert.ok(sharePanel.includes("defaultShareTemplateForReligion"));

  const templatesDir = "components/templates";
  const sceneFiles = readdirSync(templatesDir).filter((f) => f.endsWith("Scene.tsx"));
  let panelKindCount = 0;
  for (const f of sceneFiles) {
    const src = readFileSync(path.join(templatesDir, f), "utf8");
    if (src.includes("styles.pKind")) {
      assert.ok(src.includes("props.panelKind"), `${f} masih hardcode pKind`);
      panelKindCount++;
    }
  }
  assert.equal(panelKindCount, 20, "20 template Scene harus mendukung panelKind dinamis");
});
