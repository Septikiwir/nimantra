/**
 * Template registry — the single source of truth for every invitation
 * template Ulemika offers.
 *
 * Before this registry, the template list was re-typed by hand in the guest
 * dispatcher, API validation, both admin forms, the admin preview, the
 * landing catalog, and CMS normalization — each locked to "v1"–"v4". Adding
 * a template now means: add one entry here, add its component, and wire the
 * component into the three render surfaces (guest route, admin preview,
 * catalog). Every list, whitelist, and label derives from this file.
 *
 * ID scheme (decided for the 20-template expansion): new templates use
 * stable semantic IDs ("editorial-gading"); V1 and V4 stay as legacy aliases
 * because customer links already contain them. V2/V3 were removed
 * entirely on 2026-12-24 (user decision). The ID is what is
 * stored in `invitations.template_version` and what appears in the guest
 * URL `/{slug}/{template-id}` — never rename an ID after it ships. The
 * display name is marketing copy and may change in the CMS.
 *
 * This module is metadata only (no React/component imports) so server code,
 * API validation, and Node tests can import it directly.
 */

export type TemplateFamily = "editorial" | "cinematic" | "heritage" | "illustrated";

export type PhotoRequirement = "required" | "optional" | "none";

/**
 * Feature contract: which invitation fields a template actually renders.
 * The admin form uses this to warn instead of letting an operator upload an
 * asset that silently never appears (the old V1–V4 matrix trap, e.g.
 * heroVideo ignored by V2). New templates must declare this honestly.
 */
export interface TemplateCapabilities {
  /** media.heroVideo as hero background */
  heroVideo: boolean;
  /** media.galleryVideo inside the gallery section */
  galleryVideo: boolean;
  /** media.greetingText / introText salam section */
  greeting: boolean;
  /** event.livestream section */
  livestream: boolean;
  /** media.gallery photo grid */
  gallery: boolean;
  /** media.story love-story section */
  story: boolean;
  /** couple photos on the couple cards */
  couplePhotos: boolean;
  /** payment logo/chip images on gift cards */
  paymentLogos: boolean;
}


/** Surface material a template is "printed" on (Tahap A visual upgrade). */
export type TemplateMaterial = "kertas-krem" | "perkamen" | "velvet" | "damask" | "marmer" | "sutra" | "kanvas" | "kaca" | "film";

/** Thematic section headings: [eyebrow, title] pairs, written per template. */
export interface TemplateSectionTitles {
  couple: [string, string];
  events: [string, string];
  calendar: [string, string];
  story: [string, string];
  gallery: [string, string];
  gift: [string, string];
  rsvp: [string, string];
  wishes: [string, string];
}

/**
 * Visual identity contract (one scene, one iconic object, one material).
 * The engine renders from this; the catalog can describe the scene in one
 * line without hardcoding template knowledge a second time.
 */
/**
 * "Tembus Ambang" opening primitive opt-in (revamp batch 1A). Templates
 * without this keep the legacy cover exactly; batch berikutnya tinggal
 * menambah nilai enum + adegan, bukan primitif baru.
 */
export interface TemplateOpening {
  threshold: "glass-door" | "vine-gate" | "gatefold" | "medallion-door" | "gunungan" | "bamboo-gate" | "gonjong-gate" | "candi-bentar" | "ulos-bentangan" | "pucuk-tumbuh" | "gerbang-serambi" | "hong-lepas" | "gerbang-amplop" | "lorong-kapel" | "layar-samudra" | "gerbang-buku-cerita" | "layar-perdana" | "tirai-beludru" | "hanok-gate" | "lengkung-terakota" | "gerbang-sage";
  /** Tempo multiplier around the shared 5.6s beat map (1 = prototype). */
  tempo: number;
  particle: "butterfly" | "petals" | "bird" | "dragonfly";
  panel: "oval" | "leaf-arch";
}

export interface TemplateVisual {
  material: TemplateMaterial;
  /** Tembus Ambang opening; absent = legacy cover behaviour. */
  opening?: TemplateOpening;
  /** Binding object repeated on cover, dividers, and the digital envelope. */
  iconicObject: string;
  /** One-line description of the cover scene (original artwork). */
  scene: string;
  sectionTitles: TemplateSectionTitles;
}

export interface TemplateMeta {
  /** Stable ID: URL segment + template_version value. Never rename. */
  id: string;
  /** Marketing name shown in catalog/form (CMS may override on landing). */
  displayName: string;
  /** Catalog/form grouping label. */
  category: string;
  family: TemplateFamily;
  photoRequirement: PhotoRequirement;
  /** One-line character description for catalog/form helper text. */
  character: string;
  capabilities: TemplateCapabilities;
  /** Visual identity (scene/object/material/titles); engine templates set it. */
  visual?: TemplateVisual;
  /** True for the pre-registry legacy templates (V1, V4). */
  legacy?: boolean;
}

const FULL: TemplateCapabilities = {
  heroVideo: true,
  galleryVideo: true,
  greeting: true,
  livestream: true,
  gallery: true,
  story: true,
  couplePhotos: true,
  paymentLogos: true,
};

/**
 * Template versi baru: video di section hitung mundur dan video
 * galeri di-take out (keputusan user 2026-12-25), jadi kedua
 * capability video false agar form admin memberi peringatan jujur.
 * V1/V4 tetap FULL dan tidak berubah.
 */
const VERSI_BARU: TemplateCapabilities = {
  ...FULL,
  heroVideo: false,
  galleryVideo: false,
};

export const TEMPLATES: TemplateMeta[] = [
  {
    id: "v1",
    displayName: "Sage Romantis",
    category: "Klasik",
    family: "cinematic",
    photoRequirement: "required",
    character: "Foto besar dan nuansa lembut untuk kesan hangat dan personal.",
    capabilities: FULL,
    legacy: true,
  },
  {
    id: "v4",
    displayName: "Emerald Premium",
    category: "Klasik",
    family: "cinematic",
    photoRequirement: "required",
    character: "Video latar dan tipografi besar untuk nuansa mewah yang tenang.",
    capabilities: FULL,
    legacy: true,
  },
  {
    id: "editorial-gading",
    displayName: "Editorial Gading",
    category: "Modern",
    family: "editorial",
    photoRequirement: "required",
    character:
      "Majalah gading edisi khusus: gatefold simetris terbelah membuka atelier editor engraving sepia-emas, kupu-kupu kertas melintas, panel oval frosted mendarat.",
    capabilities: VERSI_BARU,
    visual: {
      material: "kertas-krem",
      opening: { threshold: "gatefold", tempo: 0.589, particle: "butterfly", panel: "oval" },
      iconicObject: "Masthead edisi khusus bermata pena",
      scene: "Cover atelier editor berbingkai floral-masthead terangkat; seam emas gatefold menyala, gatefold terbelah dari tengah, kamera zoom masuk atelier, frame mekar, kupu-kupu kertas melintas, panel oval mendarat diam.",
      sectionTitles: { couple: ["Profil", "Dua Nama, Satu Edisi"], events: ["Agenda", "Jadwal Hari Bahagia"], calendar: ["Penanda Tanggal", "Lingkari Tanggalnya"], story: ["Liputan", "Babak demi Babak"], gallery: ["Galeri Editorial", "Bingkai Pilihan Redaksi"], gift: ["Amplop Digital", "Tanda Kasih untuk Pengantin"], rsvp: ["RSVP", "Konfirmasi Kehadiran"], wishes: ["Buku Tamu", "Catatan di Margin"] },
    },
  },
  {
    id: "monogram-sakinah",
    displayName: "Monogram Sakinah",
    category: "Islami & Syar'i",
    family: "heritage",
    photoRequirement: "none",
    character:
      "Medali monogram pusaka dua rantai di pintu lengkung ruang akad yang cerah — syar'i tanpa foto wajah.",
    capabilities: {
      heroVideo: false,
      galleryVideo: false,
      greeting: true,
      livestream: true,
      gallery: false,
      story: true,
      couplePhotos: false,
      paymentLogos: false,
    },
    visual: {
      material: "perkamen",
      opening: { threshold: "medallion-door", tempo: 0.589, particle: "butterfly", panel: "oval" },
      iconicObject: "Medali monogram pusaka dua rantai",
      scene: "Cover teks di tengah; seam menyala, pintu lengkung bermedali pusaka terbelah, kamera masuk ruang akad parallax, kupu-kupu krem melintas, ruangan ditahan, panel oval mendarat diam.",
      sectionTitles: { couple: ["Mempelai", "Dua Hati dalam Sakinah"], events: ["Waktu & Tempat", "Majelis Akad dan Walimah"], calendar: ["Penanda Tanggal", "Hari yang Dinanti"], story: ["Kisah Kami", "Jalan Menuju Halal"], gallery: ["Galeri", "Momen dalam Kesederhanaan"], gift: ["Amplop Digital", "Hadiah dan Doa"], rsvp: ["RSVP", "Konfirmasi Kehadiran"], wishes: ["Ucapan & Doa", "Titipkan Doa Terbaik"] },
    },
  },
  {
    id: "sogan-keraton",
    displayName: "Sogan Keraton",
    category: "Adat",
    family: "heritage",
    photoRequirement: "optional",
    character:
      "Pintu Gebyok ukir kayu jati & mahkota Gunungan terbelah menuju Pendopo Agung Joglo berlatar Gunung Merapi, berbingkai batik Parang-Kawung soga dan ronce melati.",
    capabilities: VERSI_BARU,
    visual: {
      material: "perkamen",
      opening: { threshold: "gunungan", tempo: 0.589, particle: "bird", panel: "oval" },
      iconicObject: "Gunungan wayang ukir",
      scene: "Pintu Gebyok kayu jati bermahkota Gunungan terbelah simetris; kamera menembus Pendopo Agung Joglo & beringin kurung berlatar Merapi dengan lampu robyong prada emas, berbingkai batik Parang-Kawung & ronce melati.",
      sectionTitles: { couple: ["Mempelai", "Putra-Putri yang Berbahagia"], events: ["Waktu & Tempat", "Rangkaian Pawiwahan"], calendar: ["Penanda Tanggal", "Dina Kang Ditunggu"], story: ["Kisah Kami", "Laku Menuju Pawiwahan"], gallery: ["Galeri", "Potret Kabagyan"], gift: ["Amplop Digital", "Pisungsung Tanda Asih"], rsvp: ["RSVP", "Kabar Rawuh Panjenengan"], wishes: ["Ucapan & Doa", "Pangestu saking Panjenengan"] },
    },
  },
  {
    id: "priangan-teduh",
    displayName: "Priangan Teduh",
    category: "Adat",
    family: "heritage",
    photoRequirement: "optional",
    character:
      "Dua anyaman, satu saung: gerbang anyaman bambu terbelah ke kebun teh dan saung Priangan yang cerah.",
    capabilities: VERSI_BARU,
    visual: {
      material: "kertas-krem",
      opening: { threshold: "bamboo-gate", tempo: 0.589, particle: "dragonfly", panel: "oval" },
      iconicObject: "Gerbang anyaman bambu & saung",
      scene: "Cover berkumpul di tengah, seam cahaya menyala, gerbang anyaman terbelah dua; kamera masuk parallax tiga lapis ke kebun teh dan saung, capung melintas, lanskap ditahan tanpa teks, panel frosted border ganda mendarat diam.",
      sectionTitles: { couple: ["Mempelai", "Dua Hati di Tanah Priangan"], events: ["Waktu & Tempat", "Rangkaian Acara"], calendar: ["Penanda Tanggal", "Poé anu Dianti-anti"], story: ["Kisah Kami", "Perjalanan di Antara Bukit"], gallery: ["Galeri", "Potret Teduh Kami"], gift: ["Amplop Digital", "Tanda Kasih"], rsvp: ["RSVP", "Konfirmasi Kehadiran"], wishes: ["Ucapan & Doa", "Kirimkeun Doa Pangsaéna"] },
    },
  },
  {
    id: "songket-minang",
    displayName: "Songket Minang",
    category: "Adat",
    family: "heritage",
    photoRequirement: "optional",
    character:
      "Gerbang gonjong bermedali songket merah-emas terbelah ke halaman rumah gadang dan sawah bertingkat yang cerah.",
    capabilities: VERSI_BARU,
    visual: {
      material: "kertas-krem",
      opening: { threshold: "gonjong-gate", tempo: 0.589, particle: "butterfly", panel: "oval" },
      iconicObject: "Medali songket di gerbang gonjong",
      scene: "Cover teks di tengah; gerbang gonjong terbelah simetris, kamera masuk halaman rumah gadang parallax, kupu-kupu melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: { couple: ["Mempelai", "Anak Daro jo Marapulai"], events: ["Waktu & Tempat", "Rangkaian Baralek"], calendar: ["Penanda Tanggal", "Ari Nan Dinanti"], story: ["Kisah Kami", "Jalan Manuju Baralek"], gallery: ["Galeri", "Potret Hari Baralek"], gift: ["Amplop Digital", "Tanda Kasih"], rsvp: ["RSVP", "Kaba Kahadiran"], wishes: ["Ucapan & Doa", "Sampaikan Doa Terbaik"] },
    },
  },
  {
    id: "kamboja-bali",
    displayName: "Kamboja Bali",
    category: "Adat",
    family: "heritage",
    photoRequirement: "optional",
    character:
      "Gerbang candi bentar bermedali kamboja terbelah menuju bale halaman pura yang cerah ceria.",
    capabilities: VERSI_BARU,
    visual: {
      material: "kertas-krem",
      opening: { threshold: "candi-bentar", tempo: 0.589, particle: "dragonfly", panel: "oval" },
      iconicObject: "Medali kamboja di candi bentar",
      scene: "Cover teks di tengah; candi bentar terbelah simetris, kamera masuk halaman pura parallax menuju bale, capung melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: { couple: ["Mempelai", "Dua Hati, Satu Tujuan"], events: ["Waktu & Tempat", "Rangkaian Pawiwahan"], calendar: ["Penanda Tanggal", "Rahina sane Kaantos"], story: ["Kisah Kami", "Perjalanan Menuju Pawiwahan"], gallery: ["Galeri", "Momen Penuh Bunga"], gift: ["Amplop Digital", "Tanda Kasih"], rsvp: ["RSVP", "Konfirmasi Kehadiran"], wishes: ["Ucapan & Doa", "Kirimkan Doa Terbaik"] },
    },
  },
  {
    id: "ulos-danau",
    displayName: "Ulos Danau",
    category: "Adat",
    family: "heritage",
    photoRequirement: "optional",
    character:
      "Gerbang gorga dan ulos cerah terbelah menuju solu di Danau Toba berlatar Samosir.",
    capabilities: VERSI_BARU,
    visual: {
      material: "damask",
      opening: { threshold: "ulos-bentangan", tempo: 0.589, particle: "bird", panel: "oval" },
      iconicObject: "Medali ulos di gerbang gorga",
      scene: "Cover teks di tengah; gerbang ulos terbelah simetris, kamera masuk tepi Danau Toba parallax menuju solu, enggang melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: { couple: ["Mempelai", "Dua Hati di Tepi Danau"], events: ["Waktu & Tempat", "Rangkaian Pesta"], calendar: ["Penanda Tanggal", "Hari yang Dinanti"], story: ["Kisah Kami", "Perjalanan Mengarungi Danau"], gallery: ["Galeri", "Potret Sukacita"], gift: ["Amplop Digital", "Tanda Kasih"], rsvp: ["RSVP", "Konfirmasi Kehadiran"], wishes: ["Ucapan & Doa", "Sampaikan Doa Terbaik"] },
    },
  },
  {
    id: "pucuk-melayu",
    displayName: "Pucuk Melayu",
    category: "Adat",
    family: "heritage",
    photoRequirement: "optional",
    character:
      "Gerbang pucuk rebung bermedali tanjak terbelah menuju rumah panggung tepi sungai Melayu yang cerah.",
    capabilities: VERSI_BARU,
    visual: {
      material: "kertas-krem",
      opening: { threshold: "pucuk-tumbuh", tempo: 0.589, particle: "bird", panel: "oval" },
      iconicObject: "Medali tanjak di gerbang pucuk rebung",
      scene: "Cover teks di tengah; gerbang pucuk rebung terbelah simetris, kamera masuk tepi sungai parallax, pekaka melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: { couple: ["Mempelai", "Dua Hati Bersanding"], events: ["Waktu & Tempat", "Rangkaian Majelis"], calendar: ["Penanda Tanggal", "Hari yang Dinanti"], story: ["Kisah Kami", "Arus Menuju Bersanding"], gallery: ["Galeri", "Potret Bersanding"], gift: ["Amplop Digital", "Tanda Kasih"], rsvp: ["RSVP", "Konfirmasi Kehadiran"], wishes: ["Ucapan & Doa", "Titipkan Doa Terbaik"] },
    },
  },
  {
    id: "mihrab-zamrud",
    displayName: "Mihrab Zamrud",
    category: "Islami & Syar'i",
    family: "heritage",
    photoRequirement: "optional",
    character:
      "Gerbang serambi zamrud cerah terbelah menuju taman masjid berkubah dan bougainvillea.",
    capabilities: VERSI_BARU,
    visual: {
      material: "damask",
      opening: { threshold: "gerbang-serambi", tempo: 0.589, particle: "bird", panel: "oval" },
      iconicObject: "Medali kubah di gerbang serambi",
      scene: "Cover teks di tengah; gerbang serambi terbelah simetris, kamera masuk taman masjid parallax, mihrab tetap jauh di dinding kiblat, merpati melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: { couple: ["Mempelai", "Dua Hati dalam Ridha-Nya"], events: ["Waktu & Tempat", "Akad dan Walimah"], calendar: ["Penanda Tanggal", "Hari Akad yang Dinanti"], story: ["Kisah Kami", "Jalan Menuju Akad"], gallery: ["Galeri", "Momen Penuh Syukur"], gift: ["Amplop Digital", "Hadiah dan Doa"], rsvp: ["RSVP", "Konfirmasi Kehadiran"], wishes: ["Ucapan & Doa", "Titipkan Doa Terbaik"] },
    },
  },
  {
    id: "hong-emas",
    displayName: "Hong Emas",
    category: "Adat",
    family: "heritage",
    photoRequirement: "optional",
    character:
      "Gerbang paifang vermilion-emas bermedali hong terbelah menuju taman paviliun lampion dan peony yang cerah.",
    capabilities: VERSI_BARU,
    visual: {
      material: "sutra",
      opening: { threshold: "hong-lepas", tempo: 0.589, particle: "bird", panel: "oval" },
      iconicObject: "Medali hong emas di gerbang paifang",
      scene: "Cover teks di tengah; gerbang hong terbelah simetris, kamera masuk taman paviliun parallax, hong emas melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: { couple: ["Mempelai", "Dua Hati, Satu Keberuntungan"], events: ["Waktu & Tempat", "Rangkaian Perayaan"], calendar: ["Penanda Tanggal", "Hari Penuh Berkah"], story: ["Kisah Kami", "Benang Merah yang Mempertemukan"], gallery: ["Galeri", "Momen Kemerahan Bahagia"], gift: ["Amplop Digital", "Hongbao Tanda Kasih"], rsvp: ["RSVP", "Konfirmasi Kehadiran"], wishes: ["Ucapan & Doa", "Sampaikan Berkat Terbaik"] },
    },
  },
  {
    id: "surat-sepia",
    displayName: "Surat Sepia",
    category: "Vintage",
    family: "editorial",
    photoRequirement: "optional",
    character:
      "Gerbang amplop kantor pos vintage cerah terbelah menuju taman surat dan kotak pos coral.",
    capabilities: VERSI_BARU,
    visual: {
      material: "perkamen",
      opening: { threshold: "gerbang-amplop", tempo: 0.589, particle: "bird", panel: "oval" },
      iconicObject: "Medali segel lilin di gerbang amplop",
      scene: "Cover teks di tengah; gerbang amplop terbelah simetris, kamera masuk taman surat parallax, merpati pos melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: { couple: ["Mempelai", "Pengirim dan Penerima Hati"], events: ["Waktu & Tempat", "Jadwal Pengiriman Bahagia"], calendar: ["Penanda Tanggal", "Tanggal di Cap Pos"], story: ["Kisah Kami", "Kartu Pos demi Kartu Pos"], gallery: ["Galeri", "Album Perangko Kenangan"], gift: ["Amplop Digital", "Kirim Tanda Kasih"], rsvp: ["RSVP", "Balas Surat Ini"], wishes: ["Ucapan & Doa", "Tulis di Kartu Ucapan"] },
    },
  },
  {
    id: "kapel-putih",
    displayName: "Kapel Putih",
    category: "Pemberkatan",
    family: "cinematic",
    photoRequirement: "required",
    character:
      "Gerbang kapel putih cerah terbelah menuju taman mawar dan menara lonceng.",
    capabilities: VERSI_BARU,
    visual: {
      material: "marmer",
      opening: { threshold: "lorong-kapel", tempo: 0.589, particle: "bird", panel: "oval" },
      iconicObject: "Medali jendela mawar di gerbang kapel",
      scene: "Cover teks di tengah; gerbang kapel terbelah simetris, kamera masuk taman mawar parallax, merpati putih melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: { couple: ["Mempelai", "Dua Hati dalam Kasih"], events: ["Waktu & Tempat", "Pemberkatan dan Resepsi"], calendar: ["Penanda Tanggal", "Hari Pemberkatan"], story: ["Kisah Kami", "Perjalanan dalam Kasih"], gallery: ["Galeri", "Momen Penuh Cahaya"], gift: ["Amplop Digital", "Tanda Kasih"], rsvp: ["RSVP", "Konfirmasi Kehadiran"], wishes: ["Ucapan & Doa", "Sampaikan Doa Berkat"] },
    },
  },
  {
    id: "angin-samudra",
    displayName: "Angin Samudra",
    category: "Nature",
    family: "cinematic",
    photoRequirement: "required",
    character:
      "Dua layar krem bermedali kompas terbelah membuka teluk engraving: tebing kapur, kapel batu putih, dua perahu layar, laut slate-navy, mercusuar terracotta, bingkai kompas serta karang.",
    capabilities: VERSI_BARU,
    visual: {
      material: "kertas-krem",
      opening: { threshold: "layar-samudra", tempo: 0.589, particle: "bird", panel: "oval" },
      iconicObject: "Kompas angin samudra",
      scene: "Dua layar krem bermedali kompas terbelah oleh angin samudra; kamera meluncur masuk teluk tebing kapur dan kapel putih, sinar mercusuar terracotta berdenyut, camar melintas, kartus maritim mendarat di langit bersih.",
      sectionTitles: { couple: ["Mempelai", "Dua Hati Seirama Ombak"], events: ["Waktu & Tempat", "Berlayar Menuju Hari Bahagia"], calendar: ["Penanda Tanggal", "Hari Berangkat Berlayar"], story: ["Kisah Kami", "Arus yang Mempertemukan"], gallery: ["Galeri", "Kartu Pos dari Pantai"], gift: ["Amplop Digital", "Tanda Kasih"], rsvp: ["RSVP", "Konfirmasi Kehadiran"], wishes: ["Ucapan & Doa", "Titipkan pada Angin Laut"] },
    },
  },
  {
    id: "ilustrasi-berdua",
    displayName: "Ilustrasi Berdua",
    category: "Tanpa Foto",
    family: "illustrated",
    photoRequirement: "none",
    character:
      "Gerbang buku cerita cerah terbelah menuju taman piknik ilustrasi pasangan dari belakang.",
    capabilities: {
      heroVideo: false,
      galleryVideo: false,
      greeting: true,
      livestream: true,
      gallery: false,
      story: true,
      couplePhotos: false,
      paymentLogos: true,
    },
    visual: {
      material: "kanvas",
      opening: { threshold: "gerbang-buku-cerita", tempo: 0.589, particle: "butterfly", panel: "oval" },
      iconicObject: "Dua balon hati",
      scene: "Cover teks di tengah; gerbang buku cerita terbelah simetris, kamera masuk taman piknik parallax, kupu-kupu melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: { couple: ["Mempelai", "Dua Tokoh Utama Cerita Ini"], events: ["Waktu & Tempat", "Jadwal Petualangan Kami"], calendar: ["Penanda Tanggal", "Lingkari di Kalender"], story: ["Kisah Kami", "Komik Pendek Kami"], gallery: ["Galeri", "Panel Ilustrasi Kami"], gift: ["Amplop Digital", "Kirim Tanda Kasih"], rsvp: ["RSVP", "Ikut Main di Hari Kami?"], wishes: ["Ucapan & Doa", "Tulis di Papan Ucapan"] },
    },
  },
  {
    id: "taman-sage",
    displayName: "Taman Sage",
    category: "Floral",
    family: "cinematic",
    photoRequirement: "required",
    character:
      "Gerbang trellis sage cerah terbelah menuju kebun herba bertingkat dan gazebo kecil.",
    capabilities: VERSI_BARU,
    visual: {
      material: "kertas-krem",
      opening: { threshold: "gerbang-sage", tempo: 0.589, particle: "butterfly", panel: "oval" },
      iconicObject: "Medali kuningan di gerbang sage",
      scene: "Cover teks di tengah; gerbang sage terbelah simetris, kamera masuk kebun herba parallax menuju gazebo, kupu-kupu melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: { couple: ["Mempelai", "Dua Hati di Taman Pagi"], events: ["Waktu & Tempat", "Berjumpa di Taman"], calendar: ["Penanda Tanggal", "Hari Taman Bermekaran"], story: ["Kisah Kami", "Tumbuh Bersama"], gallery: ["Galeri", "Kolase Taman Kami"], gift: ["Amplop Digital", "Tanda Kasih"], rsvp: ["RSVP", "Konfirmasi Kehadiran"], wishes: ["Ucapan & Doa", "Titipkan di Bangku Taman"] },
    },
  },
  {
    id: "noir-sinematik",
    displayName: "Noir Sinematik",
    category: "Luxury",
    family: "cinematic",
    photoRequirement: "required",
    character:
      "Tirai marquee bioskop vintage warna cerah terbelah menuju jalan kota sinema berlampu.",
    capabilities: VERSI_BARU,
    visual: {
      material: "film",
      opening: { threshold: "layar-perdana", tempo: 0.589, particle: "bird", panel: "oval" },
      iconicObject: "Medali rol film di gerbang marquee",
      scene: "Cover teks di tengah; gerbang marquee terbelah simetris, kamera masuk jalan sinema parallax, burung kertas melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: { couple: ["Pemeran Utama", "Dua Bintang Satu Layar"], events: ["Jadwal Tayang", "Premiere Hari Bahagia"], calendar: ["Penanda Tanggal", "Tanggal Rilis Kami"], story: ["Di Balik Layar", "Adegan demi Adegan"], gallery: ["Galeri Sinematik", "Bingkai Pilihan"], gift: ["Amplop Digital", "Tanda Kasih"], rsvp: ["RSVP", "Amankan Kursimu"], wishes: ["Buku Tamu", "Ulasan untuk Pengantin"] },
    },
  },
  {
    id: "beludru-burgundy",
    displayName: "Beludru Burgundy",
    category: "Luxury",
    family: "heritage",
    photoRequirement: "required",
    character:
      "Tirai beludru burgundy cerah terbelah menuju ballroom taman istana berchandelier dan peony.",
    capabilities: VERSI_BARU,
    visual: {
      material: "velvet",
      opening: { threshold: "tirai-beludru", tempo: 0.589, particle: "butterfly", panel: "oval" },
      iconicObject: "Medali chandelier di tirai beludru",
      scene: "Cover teks di tengah; tirai beludru terbelah simetris, kamera masuk ballroom taman parallax, kupu-kupu melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: { couple: ["Mempelai", "Dua Hati dalam Kemewahan Klasik"], events: ["Waktu & Tempat", "Malam Resepsi Agung"], calendar: ["Penanda Tanggal", "Malam yang Dinanti"], story: ["Kisah Kami", "Babak Klasik Kami"], gallery: ["Galeri", "Potret dalam Bingkai Oval"], gift: ["Amplop Digital", "Tanda Kasih"], rsvp: ["RSVP", "Konfirmasi Kehadiran"], wishes: ["Ucapan & Doa", "Sampaikan Doa Terbaik"] },
    },
  },
  {
    id: "pastel-seoul",
    displayName: "Pastel Seoul",
    category: "Modern",
    family: "illustrated",
    photoRequirement: "required",
    character:
      "Gerbang hanok pastel cerah terbelah menuju taman istana Korea bersakura dan paviliun.",
    capabilities: VERSI_BARU,
    visual: {
      material: "kertas-krem",
      opening: { threshold: "hanok-gate", tempo: 0.589, particle: "butterfly", panel: "oval" },
      iconicObject: "Medali sakura di gerbang hanok",
      scene: "Cover teks di tengah; gerbang hanok terbelah simetris, kamera masuk taman istana parallax, kupu-kupu melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: { couple: ["Mempelai", "Dua Hati, Satu Album"], events: ["Waktu & Tempat", "Janji di Hari Bahagia"], calendar: ["Penanda Tanggal", "Lingkari dengan Stiker"], story: ["Kisah Kami", "Album Kecil Kami"], gallery: ["Galeri", "Polaroid Kenangan"], gift: ["Amplop Digital", "Kirim Tanda Kasih"], rsvp: ["RSVP", "Bisa Datang, Kan?"], wishes: ["Ucapan & Doa", "Tulis di Kartu Pesan"] },
    },
  },
  {
    id: "taman-kaca",
    displayName: "Taman Kaca",
    category: "Floral",
    family: "cinematic",
    photoRequirement: "required",
    character:
      "Pintu rumah kaca turquoise cerah terbelah menuju glasshouse tropis dan air mancur.",
    capabilities: VERSI_BARU,
    visual: {
      material: "kaca",
      opening: { threshold: "glass-door", tempo: 0.589, particle: "butterfly", panel: "oval" },
      iconicObject: "Medali kubah kaca di pintu rumah kaca",
      scene: "Cover teks di tengah; pintu rumah kaca terbelah simetris, kamera masuk glasshouse parallax, kupu-kupu melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: { couple: ["Mempelai", "Dua Hati di Rumah Kaca"], events: ["Waktu & Tempat", "Berjumpa di Taman Kaca"], calendar: ["Penanda Tanggal", "Hari Kelopak Jatuh"], story: ["Kisah Kami", "Mekar Perlahan"], gallery: ["Galeri", "Mosaik Bunga Kami"], gift: ["Amplop Digital", "Tanda Kasih"], rsvp: ["RSVP", "Konfirmasi Kehadiran"], wishes: ["Ucapan & Doa", "Titipkan pada Kelopak"] },
    },
  },
  {
    id: "terakota-rustic",
    displayName: "Terakota Rustic",
    category: "Nature",
    family: "illustrated",
    photoRequirement: "required",
    character:
      "Gerbang lengkung terakota cerah terbelah menuju halaman rustic bunga matahari dan zaitun.",
    capabilities: VERSI_BARU,
    visual: {
      material: "perkamen",
      opening: { threshold: "lengkung-terakota", tempo: 0.589, particle: "butterfly", panel: "oval" },
      iconicObject: "Medali matahari di gerbang terakota",
      scene: "Cover teks di tengah; gerbang terakota terbelah simetris, kamera masuk halaman rustic parallax, lebah melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: { couple: ["Mempelai", "Dua Hati Sehangat Tanah"], events: ["Waktu & Tempat", "Berjumpa di Halaman Rustic"], calendar: ["Penanda Tanggal", "Hari yang Ditandai Tag"], story: ["Kisah Kami", "Timeline Tali Kami"], gallery: ["Galeri", "Papan Foto Kami"], gift: ["Amplop Digital", "Tanda Kasih"], rsvp: ["RSVP", "Konfirmasi Kehadiran"], wishes: ["Ucapan & Doa", "Tulis di Kartu Gantung"] },
    },
  },
];

export const TEMPLATE_IDS: string[] = TEMPLATES.map((t) => t.id);

/**
 * Tier template Tahap 7 Batch 2. Klasifikasi metadata saja: komponen,
 * CSS, dan dummy katalog V1–V4 tidak diubah. Standard = desain dasar
 * yang ringan; Premium = keluarga adat/editorial lengkap; Signature =
 * pembuka sinematik/luxury (termasuk V4 Emerald Premium dan dua hasil
 * revamp Tembus Ambang). Hak akses per paket ada di lib/entitlements.ts
 * dan dicerminkan trigger SQL stage7_template_branding_storage.sql —
 * ubah ketiganya bersamaan.
 */
export type TemplateTier = "standard" | "premium" | "signature";

export const TEMPLATE_TIERS: Record<string, TemplateTier> = {
  v1: "standard",
  "monogram-sakinah": "standard",
  "priangan-teduh": "standard",
  "ilustrasi-berdua": "standard",
  "pastel-seoul": "standard",
  "terakota-rustic": "standard",
  "editorial-gading": "premium",
  "sogan-keraton": "premium",
  "songket-minang": "premium",
  "kamboja-bali": "premium",
  "ulos-danau": "premium",
  "pucuk-melayu": "premium",
  "mihrab-zamrud": "premium",
  "hong-emas": "premium",
  "surat-sepia": "premium",
  "kapel-putih": "premium",
  "angin-samudra": "premium",
  v4: "signature",
  "taman-sage": "signature",
  "noir-sinematik": "signature",
  "beludru-burgundy": "signature",
  "taman-kaca": "signature",
};

export const TEMPLATE_TIER_LABEL: Record<TemplateTier, string> = {
  standard: "Standard",
  premium: "Premium",
  signature: "Signature",
};

/** Paket terendah yang membuka tier ini (copy katalog/form). */
export const TEMPLATE_TIER_MINIMUM_PLAN: Record<TemplateTier, string> = {
  standard: "Semua paket, termasuk trial",
  premium: "Paket Favorit atau vendor Starter",
  signature: "Paket Premium atau vendor Silver",
};

/**
 * Harga tampil di kartu katalog per tier: harga paket terendah yang
 * membuka tier itu (Sederhana/Favorit/Premium), dengan harga coret
 * mark-up dan badge DISC 40% di pojok kartu.
 */
export const TEMPLATE_TIER_PRICE: Record<
  TemplateTier,
  { price: number; compareAt: number; discountPercent: number }
> = {
  standard: { price: 99000, compareAt: 165000, discountPercent: 40 },
  premium: { price: 149000, compareAt: 249000, discountPercent: 40 },
  signature: { price: 249000, compareAt: 415000, discountPercent: 40 },
};

export function formatRupiah(value: number): string {
  return `Rp${value.toLocaleString("id-ID")}`;
}

export function templateTier(id: string): TemplateTier {
  return TEMPLATE_TIERS[id] ?? "standard";
}

const BY_ID = new Map(TEMPLATES.map((t) => [t.id, t]));

export function isTemplateId(value: unknown): value is string {
  return typeof value === "string" && BY_ID.has(value);
}

export function getTemplateMeta(id: string): TemplateMeta | undefined {
  return BY_ID.get(id);
}

/** Human label for badges/pickers: "Editorial Gading" or legacy "Template V1". */
export function templateLabel(id: string): string {
  const meta = BY_ID.get(id);
  if (!meta) return id;
  return meta.legacy ? `${meta.displayName} (${id.toUpperCase()})` : meta.displayName;
}

export function photoRequirementLabel(req: PhotoRequirement): string {
  if (req === "required") return "Perlu foto";
  if (req === "optional") return "Foto opsional";
  return "Tanpa foto";
}

/**
 * Tag katalog sebuah template: kategori utamanya, ditambah tag
 * "Tanpa Foto" untuk template photoRequirement "none" (Monogram
 * Sakinah dan Ilustrasi Berdua). Monogram tetap memegang kategori
 * "Islami & Syar'i" sekaligus masuk tag "Tanpa Foto"; Ilustrasi
 * Berdua kategorinya memang "Tanpa Foto", jadi tidak diduplikat.
 */
export function templateTags(meta: TemplateMeta): string[] {
  const tags = [meta.category];
  if (meta.photoRequirement === "none" && !tags.includes("Tanpa Foto")) {
    tags.push("Tanpa Foto");
  }
  return tags;
}

/** Templates grouped by category, preserving registry order. */
export function templatesByCategory(): { category: string; templates: TemplateMeta[] }[] {
  const groups: { category: string; templates: TemplateMeta[] }[] = [];
  for (const t of TEMPLATES) {
    let group = groups.find((g) => g.category === t.category);
    if (!group) {
      group = { category: t.category, templates: [] };
      groups.push(group);
    }
    group.templates.push(t);
  }
  return groups;
}
