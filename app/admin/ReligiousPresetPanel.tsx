"use client";

import React, { useMemo, useState } from "react";
import {
  getReligionPreset,
  isReligionKey,
  RELIGIOUS_PRESETS,
  type ReligionKey,
} from "@/lib/religious-presets";

export interface PresetMediaState {
  religion: ReligionKey | "";
  greetingText: string;
  introText: string;
  quoteText: string;
  quoteRef: string;
}

export interface PresetEventTitleState {
  akadTitle: string;
  resepsiTitle: string;
  coverEyebrow: string;
}

function isBuiltInOrEmptyText(
  value: string,
  getter: (p: (typeof RELIGIOUS_PRESETS)[number]) => string[]
): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  return RELIGIOUS_PRESETS.some((preset) =>
    getter(preset).some((candidate) => candidate.trim() === trimmed)
  );
}

/**
 * Panel pemilih agama (6 agama resmi Indonesia + Universal) beserta daftar
 * kutipan kitab suci & salam pembuka siap pakai untuk form Admin/Dashboard.
 */
export function ReligiousPresetPanel({
  template,
  media,
  eventTitles,
  onPatch,
}: {
  template: string;
  media: PresetMediaState;
  eventTitles: PresetEventTitleState;
  onPatch: (
    nextMedia: Partial<PresetMediaState>,
    nextEvent?: Partial<PresetEventTitleState>
  ) => void;
}) {
  const selectedPreset = useMemo(
    () => getReligionPreset(media.religion),
    [media.religion]
  );

  // Cocokkan ID ayat yang sedang terisi bila berasal dari preset.
  const matchedQuoteId = useMemo(() => {
    if (!selectedPreset) return "";
    const matched = selectedPreset.quotes.find(
      (q) =>
        q.ref === media.quoteRef.trim() || q.text === media.quoteText.trim()
    );
    return matched?.id || selectedPreset.quotes[0]?.id || "";
  }, [selectedPreset, media.quoteRef, media.quoteText]);

  const [pickedQuoteId, setPickedQuoteId] = useState<string>("");
  const activeQuoteId = pickedQuoteId || matchedQuoteId;
  const activeQuote =
    selectedPreset?.quotes.find((q) => q.id === activeQuoteId) ||
    selectedPreset?.quotes[0] ||
    null;

  const hasCustomCopy =
    !isBuiltInOrEmptyText(media.greetingText, (p) => [p.greeting]) ||
    !isBuiltInOrEmptyText(media.introText, (p) => [p.intro]) ||
    !isBuiltInOrEmptyText(media.quoteText, (p) => p.quotes.map((q) => q.text)) ||
    !isBuiltInOrEmptyText(media.quoteRef, (p) => p.quotes.map((q) => q.ref));

  const visualNotice = useMemo(() => {
    if (!selectedPreset) return "";
    if (
      (template === "monogram-sakinah" || template === "mihrab-zamrud") &&
      selectedPreset.key !== "islam"
    ) {
      return "Template ini memiliki ilustrasi/ornamen arsitektur bernuansa Islami, namun seluruh teks salam, pengantar, kutipan, dan judul acara tetap mengikuti pilihan agamamu.";
    }
    if (
      template === "kapel-putih" &&
      selectedPreset.key !== "kristen" &&
      selectedPreset.key !== "katolik"
    ) {
      return "Template Kapel Putih memiliki ornamen kapel/pemberkatan, namun seluruh teks salam, pengantar, kutipan, dan judul acara tetap mengikuti pilihan agamamu.";
    }
    return "";
  }, [selectedPreset, template]);

  const applyReligionDefaults = (
    religionValue: ReligionKey | "",
    forceOverwrite = false
  ) => {
    if (!isReligionKey(religionValue)) {
      onPatch({ religion: "" });
      setPickedQuoteId("");
      return;
    }
    const preset = getReligionPreset(religionValue);
    if (!preset) return;
    const firstQuote = preset.quotes[0];
    setPickedQuoteId(firstQuote?.id || "");

    const mediaPatch: Partial<PresetMediaState> = { religion: religionValue };
    const eventPatch: Partial<PresetEventTitleState> = {};

    if (
      forceOverwrite ||
      isBuiltInOrEmptyText(media.greetingText, (p) => [p.greeting])
    ) {
      mediaPatch.greetingText = preset.greeting;
    }
    if (
      forceOverwrite ||
      isBuiltInOrEmptyText(media.introText, (p) => [p.intro])
    ) {
      mediaPatch.introText = preset.intro;
    }
    if (
      firstQuote &&
      (forceOverwrite ||
        (isBuiltInOrEmptyText(media.quoteText, (p) =>
          p.quotes.map((q) => q.text)
        ) &&
          isBuiltInOrEmptyText(media.quoteRef, (p) =>
            p.quotes.map((q) => q.ref)
          )))
    ) {
      mediaPatch.quoteText = firstQuote.text;
      mediaPatch.quoteRef = firstQuote.ref;
    }

    if (
      forceOverwrite ||
      isBuiltInOrEmptyText(eventTitles.akadTitle, (p) => [p.ceremonyTitle])
    ) {
      eventPatch.akadTitle = preset.ceremonyTitle;
    }
    if (
      forceOverwrite ||
      isBuiltInOrEmptyText(eventTitles.resepsiTitle, (p) => [p.receptionTitle])
    ) {
      eventPatch.resepsiTitle = preset.receptionTitle;
    }
    if (
      forceOverwrite ||
      isBuiltInOrEmptyText(eventTitles.coverEyebrow, (p) => [p.panelEyebrow])
    ) {
      eventPatch.coverEyebrow = preset.panelEyebrow;
    }

    onPatch(mediaPatch, eventPatch);
  };

  const applyQuote = (quoteId: string) => {
    setPickedQuoteId(quoteId);
    if (!selectedPreset) return;
    const q = selectedPreset.quotes.find((item) => item.id === quoteId);
    if (!q) return;
    onPatch({ quoteText: q.text, quoteRef: q.ref });
  };

  return (
    <div
      className="admin-card md:col-span-2"
      style={{
        background: "#f8fafc",
        border: "1px solid #e2e8f0",
        padding: "1rem 1.15rem",
        borderRadius: "14px",
        marginBottom: "0.25rem",
      }}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="religious-preset-select"
            style={{
              display: "block",
              fontWeight: 600,
              fontSize: "0.875rem",
              marginBottom: "0.35rem",
              color: "#334155",
            }}
          >
            Tradisi / Agama Acara
          </label>
          <select
            id="religious-preset-select"
            className="admin-input"
            style={{ fontWeight: 400 }}
            value={media.religion || ""}
            onChange={(e) =>
              applyReligionDefaults(e.target.value as ReligionKey | "")
            }
          >
            <option value="">
              — Ikuti bawaan template / isi manual —
            </option>
            {RELIGIOUS_PRESETS.map((preset) => (
              <option key={preset.key} value={preset.key}>
                {preset.label} ({preset.greeting})
              </option>
            ))}
          </select>
          <span className="admin-helper" style={{ display: "block", marginTop: 6 }}>
            Mendukung 6 agama resmi Indonesia (Islam, Kristen Protestan, Katolik,
            Hindu, Buddha, Konghucu) serta Universal. Memengaruhi default salam,
            kutipan, judul acara, dan pesan share WhatsApp.
          </span>
        </div>

        <div>
          <label
            htmlFor="religious-quote-select"
            style={{
              display: "block",
              fontWeight: 600,
              fontSize: "0.875rem",
              marginBottom: "0.35rem",
              color: "#334155",
            }}
          >
            Pilih Ayat / Kutipan Kitab Suci Siap Pakai
          </label>
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            <select
              id="religious-quote-select"
              className="admin-input"
              style={{ fontWeight: 400 }}
              disabled={!selectedPreset}
              value={activeQuote?.id || ""}
              onChange={(e) => applyQuote(e.target.value)}
            >
              {!selectedPreset ? (
                <option value="">Pilih agama di sebelah kiri dahulu</option>
              ) : (
                selectedPreset.quotes.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.ref} — {q.text.slice(0, 56)}…
                  </option>
                ))
              )}
            </select>
            {selectedPreset && activeQuote && (
              <button
                type="button"
                className="admin-btn admin-btn-ghost"
                style={{ whiteSpace: "nowrap", flexShrink: 0 }}
                onClick={() =>
                  onPatch({
                    quoteText: activeQuote.text,
                    quoteRef: activeQuote.ref,
                  })
                }
              >
                Pakai Ayat Ini
              </button>
            )}
          </div>
          {selectedPreset && (
            <span className="admin-helper" style={{ display: "block", marginTop: 6 }}>
              {selectedPreset.shortDesc}
            </span>
          )}
        </div>
      </div>

      {selectedPreset && (
        <div
          style={{
            marginTop: "0.85rem",
            paddingTop: "0.75rem",
            borderTop: "1px solid #e2e8f0",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
          }}
        >
          <span style={{ fontSize: "0.8125rem", color: "#475569" }}>
            Preset aktif: <strong>{selectedPreset.label}</strong> · Acara:{" "}
            <strong>{selectedPreset.ceremonyTitle}</strong> &amp;{" "}
            <strong>{selectedPreset.receptionTitle}</strong>
            {hasCustomCopy
              ? " · Teks khusus yang sudah Anda ketik tetap dipertahankan."
              : ""}
          </span>
          <button
            type="button"
            className="admin-btn admin-btn-ghost"
            onClick={() => applyReligionDefaults(selectedPreset.key, true)}
          >
            Terapkan Salam, Pengantar, Ayat &amp; Judul Acara
          </button>
        </div>
      )}

      {visualNotice && (
        <p
          className="admin-form-warning"
          role="note"
          style={{ marginTop: "0.65rem", marginBottom: 0 }}
        >
          {visualNotice}
        </p>
      )}
    </div>
  );
}
