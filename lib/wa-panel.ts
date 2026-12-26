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

/**
 * Penanda panel chat sudah pernah muncul dalam sesi ini.
 *
 * Setiap halaman publik memasang FloatingWhatsapp-nya sendiri, jadi
 * state React saja tidak cukup: tanpa penanda bersama, panel yang
 * sudah muncul (dan ditutup) di satu halaman akan muncul otomatis
 * lagi begitu user pindah halaman lewat navbar/footer atau membuka
 * halaman template/demo. Penanda disimpan di sessionStorage agar
 * bertahan antarhalaman selama tab/sesi yang sama — sesi baru
 * (tab dibuka lagi) panel boleh muncul otomatis sekali lagi.
 * Variabel modul menjadi cadangan untuk navigasi sisi klien bila
 * sessionStorage tidak tersedia.
 */
export const WHATSAPP_PANEL_AUTO_SHOWN_KEY = "ulemika:wa-panel-auto-shown";

let autoShownInMemory = false;

export function hasWhatsappPanelAutoShown(): boolean {
  if (autoShownInMemory) return true;
  try {
    return window.sessionStorage.getItem(WHATSAPP_PANEL_AUTO_SHOWN_KEY) === "1";
  } catch {
    return false;
  }
}

export function markWhatsappPanelAutoShown() {
  autoShownInMemory = true;
  try {
    window.sessionStorage.setItem(WHATSAPP_PANEL_AUTO_SHOWN_KEY, "1");
  } catch {
    // Tanpa sessionStorage penanda hanya hidup selama navigasi
    // sisi klien dalam tab ini; panel tetap tidak muncul berulang
    // selama user tidak memuat ulang halaman secara penuh.
  }
}
