/**
 * Jembatan tombol chat di kartu tema ke panel chat WhatsApp melayang.
 *
 * Panelnya dirender FloatingWhatsapp (app/LandingChrome.tsx), sedangkan
 * tombol chat ada di kartu tema (app/CatalogGrid.tsx) — keduanya tidak
 * berbagi state React, jadi tombol mengirim event window ini dan panel
 * mendengarkannya: panel muncul terbuka (juga bila sebelumnya sudah
 * ditutup user) dengan pesan konteks template sudah terisi.
 */
export const OPEN_WHATSAPP_PANEL_EVENT = "ulemika:open-whatsapp-panel";

export type OpenWhatsappPanelDetail = {
  /** Pesan awal yang diisikan ke kotak tulis panel, bila ada. */
  message?: string;
};

export function openWhatsappPanel(message?: string) {
  window.dispatchEvent(
    new CustomEvent<OpenWhatsappPanelDetail>(OPEN_WHATSAPP_PANEL_EVENT, {
      detail: { message },
    }),
  );
}
