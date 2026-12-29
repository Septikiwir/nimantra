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

/** Thematic section headings: [eyebrow, title] pairs aligned across templates. */
export interface TemplateSectionTitles {
  couple: [string, string];
  events: [string, string];
  livestream: [string, string];
  calendar: [string, string];
  story: [string, string];
  gallery: [string, string];
  gift: [string, string];
  rsvp: [string, string];
  wishes: [string, string];
}

/** Eyebrow & title section seragam mengikuti konvensi V1/V4. */
export const UNIFORM_SECTION_TITLES: TemplateSectionTitles = {
  couple: ["Mempelai", "Bride & Groom"],
  events: ["Waktu & Tempat", "Time & Place"],
  livestream: ["Saksikan Bersama", "Live Streaming"],
  calendar: ["Hari Bahagia", "Save the Date"],
  story: ["Perjalanan Cinta", "Our Love Story"],
  gallery: ["Kenangan", "Photo Gallery"],
  gift: ["Hadiah Pernikahan", "Wedding Gift"],
  rsvp: ["Konfirmasi & Harapan", "RSVP & Wishes"],
  wishes: ["Ucapan & Doa", "Wishes"],
};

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
    category: "Sinematik Video",
    family: "cinematic",
    photoRequirement: "required",
    character: "Foto besar dan nuansa lembut untuk kesan hangat dan personal.",
    capabilities: FULL,
    legacy: true,
  },
  {
    id: "v4",
    displayName: "Emerald Premium",
    category: "Sinematik Video",
    family: "cinematic",
    photoRequirement: "required",
    character: "Video latar dan tipografi besar untuk nuansa mewah yang tenang.",
    capabilities: FULL,
    legacy: true,
  },
  {
    id: "editorial-gading",
    displayName: "Editorial Gading",
    category: "Minimalis",
    family: "editorial",
    photoRequirement: "optional",
    character:
      "Majalah gading edisi khusus: gatefold simetris terbelah membuka atelier editor engraving sepia-emas, kupu-kupu kertas melintas, panel oval frosted mendarat.",
    capabilities: VERSI_BARU,
    visual: {
      material: "kertas-krem",
      opening: { threshold: "gatefold", tempo: 0.589, particle: "butterfly", panel: "oval" },
      iconicObject: "Masthead edisi khusus bermata pena",
      scene: "Cover atelier editor berbingkai floral-masthead terangkat; seam emas gatefold menyala, gatefold terbelah dari tengah, kamera zoom masuk atelier, frame mekar, kupu-kupu kertas melintas, panel oval mendarat diam.",
      sectionTitles: UNIFORM_SECTION_TITLES,
    },
  },
  {
    id: "monogram-sakinah",
    displayName: "Monogram Sakinah",
    category: "Minimalis",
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
      sectionTitles: UNIFORM_SECTION_TITLES,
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
      sectionTitles: UNIFORM_SECTION_TITLES,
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
      sectionTitles: UNIFORM_SECTION_TITLES,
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
      sectionTitles: UNIFORM_SECTION_TITLES,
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
      sectionTitles: UNIFORM_SECTION_TITLES,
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
      sectionTitles: UNIFORM_SECTION_TITLES,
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
      sectionTitles: UNIFORM_SECTION_TITLES,
    },
  },
  {
    id: "mihrab-zamrud",
    displayName: "Mihrab Zamrud",
    category: "Mewah",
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
      sectionTitles: UNIFORM_SECTION_TITLES,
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
      sectionTitles: UNIFORM_SECTION_TITLES,
    },
  },
  {
    id: "surat-sepia",
    displayName: "Surat Sepia",
    category: "Minimalis",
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
      sectionTitles: UNIFORM_SECTION_TITLES,
    },
  },
  {
    id: "kapel-putih",
    displayName: "Kapel Putih",
    category: "Mewah",
    family: "cinematic",
    photoRequirement: "optional",
    character:
      "Gerbang kapel putih cerah terbelah menuju taman mawar dan menara lonceng.",
    capabilities: VERSI_BARU,
    visual: {
      material: "marmer",
      opening: { threshold: "lorong-kapel", tempo: 0.589, particle: "bird", panel: "oval" },
      iconicObject: "Medali jendela mawar di gerbang kapel",
      scene: "Cover teks di tengah; gerbang kapel terbelah simetris, kamera masuk taman mawar parallax, merpati putih melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: UNIFORM_SECTION_TITLES,
    },
  },
  {
    id: "angin-samudra",
    displayName: "Angin Samudra",
    category: "Mewah",
    family: "cinematic",
    photoRequirement: "optional",
    character:
      "Dua layar krem bermedali kompas terbelah membuka teluk engraving: tebing kapur, kapel batu putih, dua perahu layar, laut slate-navy, mercusuar terracotta, bingkai kompas serta karang.",
    capabilities: VERSI_BARU,
    visual: {
      material: "kertas-krem",
      opening: { threshold: "layar-samudra", tempo: 0.589, particle: "bird", panel: "oval" },
      iconicObject: "Kompas angin samudra",
      scene: "Dua layar krem bermedali kompas terbelah oleh angin samudra; kamera meluncur masuk teluk tebing kapur dan kapel putih, sinar mercusuar terracotta berdenyut, camar melintas, kartus maritim mendarat di langit bersih.",
      sectionTitles: UNIFORM_SECTION_TITLES,
    },
  },
  {
    id: "ilustrasi-berdua",
    displayName: "Ilustrasi Berdua",
    category: "Minimalis",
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
      sectionTitles: UNIFORM_SECTION_TITLES,
    },
  },
  {
    id: "taman-sage",
    displayName: "Taman Sage",
    category: "Mewah",
    family: "cinematic",
    photoRequirement: "optional",
    character:
      "Gerbang trellis sage cerah terbelah menuju kebun herba bertingkat dan gazebo kecil.",
    capabilities: VERSI_BARU,
    visual: {
      material: "kertas-krem",
      opening: { threshold: "gerbang-sage", tempo: 0.589, particle: "butterfly", panel: "oval" },
      iconicObject: "Medali kuningan di gerbang sage",
      scene: "Cover teks di tengah; gerbang sage terbelah simetris, kamera masuk kebun herba parallax menuju gazebo, kupu-kupu melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: UNIFORM_SECTION_TITLES,
    },
  },
  {
    id: "noir-sinematik",
    displayName: "Noir Sinematik",
    category: "Mewah",
    family: "cinematic",
    photoRequirement: "optional",
    character:
      "Tirai marquee bioskop vintage warna cerah terbelah menuju jalan kota sinema berlampu.",
    capabilities: VERSI_BARU,
    visual: {
      material: "film",
      opening: { threshold: "layar-perdana", tempo: 0.589, particle: "bird", panel: "oval" },
      iconicObject: "Medali rol film di gerbang marquee",
      scene: "Cover teks di tengah; gerbang marquee terbelah simetris, kamera masuk jalan sinema parallax, burung kertas melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: UNIFORM_SECTION_TITLES,
    },
  },
  {
    id: "beludru-burgundy",
    displayName: "Beludru Burgundy",
    category: "Mewah",
    family: "heritage",
    photoRequirement: "optional",
    character:
      "Tirai beludru burgundy cerah terbelah menuju ballroom taman istana berchandelier dan peony.",
    capabilities: VERSI_BARU,
    visual: {
      material: "velvet",
      opening: { threshold: "tirai-beludru", tempo: 0.589, particle: "butterfly", panel: "oval" },
      iconicObject: "Medali chandelier di tirai beludru",
      scene: "Cover teks di tengah; tirai beludru terbelah simetris, kamera masuk ballroom taman parallax, kupu-kupu melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: UNIFORM_SECTION_TITLES,
    },
  },
  {
    id: "pastel-seoul",
    displayName: "Pastel Seoul",
    category: "Minimalis",
    family: "illustrated",
    photoRequirement: "optional",
    character:
      "Gerbang hanok pastel cerah terbelah menuju taman istana Korea bersakura dan paviliun.",
    capabilities: VERSI_BARU,
    visual: {
      material: "kertas-krem",
      opening: { threshold: "hanok-gate", tempo: 0.589, particle: "butterfly", panel: "oval" },
      iconicObject: "Medali sakura di gerbang hanok",
      scene: "Cover teks di tengah; gerbang hanok terbelah simetris, kamera masuk taman istana parallax, kupu-kupu melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: UNIFORM_SECTION_TITLES,
    },
  },
  {
    id: "taman-kaca",
    displayName: "Taman Kaca",
    category: "Mewah",
    family: "cinematic",
    photoRequirement: "optional",
    character:
      "Pintu rumah kaca turquoise cerah terbelah menuju glasshouse tropis dan air mancur.",
    capabilities: VERSI_BARU,
    visual: {
      material: "kaca",
      opening: { threshold: "glass-door", tempo: 0.589, particle: "butterfly", panel: "oval" },
      iconicObject: "Medali kubah kaca di pintu rumah kaca",
      scene: "Cover teks di tengah; pintu rumah kaca terbelah simetris, kamera masuk glasshouse parallax, kupu-kupu melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: UNIFORM_SECTION_TITLES,
    },
  },
  {
    id: "terakota-rustic",
    displayName: "Terakota Rustic",
    category: "Mewah",
    family: "illustrated",
    photoRequirement: "optional",
    character:
      "Gerbang lengkung terakota cerah terbelah menuju halaman rustic bunga matahari dan zaitun.",
    capabilities: VERSI_BARU,
    visual: {
      material: "perkamen",
      opening: { threshold: "lengkung-terakota", tempo: 0.589, particle: "butterfly", panel: "oval" },
      iconicObject: "Medali matahari di gerbang terakota",
      scene: "Cover teks di tengah; gerbang terakota terbelah simetris, kamera masuk halaman rustic parallax, lebah melintas, lanskap ditahan, panel frosted border ganda mendarat diam.",
      sectionTitles: UNIFORM_SECTION_TITLES,
    },
  },
  {
    id: "lengkung-krem",
    displayName: "Lengkung Krem",
    category: "Sinematik Video",
    family: "cinematic",
    photoRequirement: "required",
    character: "Galeri ivory sunyi: foto lengkung arch bingkai beige, tipografi kapital renggang, video hero dan galeri seperti V1/V4.",
    capabilities: FULL,
    visual: { material: "kertas-krem", iconicObject: "Lengkung arch beige", scene: "Cover ivory, foto arch terungkap clip-path dari bawah, nama kapital renggang berkumpul di tengah, tombol persegi beige.", sectionTitles: UNIFORM_SECTION_TITLES },
  },
  {
    id: "kelabu-bokeh",
    displayName: "Kelabu Bokeh",
    category: "Sinematik Video",
    family: "cinematic",
    photoRequirement: "required",
    character: "Foto hitam-putih memenuhi layar, script putih besar, bokeh melayang, countdown di cover, video hero dan galeri.",
    capabilities: FULL,
    visual: { material: "film", iconicObject: "Titik bokeh melayang", scene: "Cover foto monokrom full-bleed menajam perlahan, bokeh naik, nama script putih kiri-bawah, tombol outline pill.", sectionTitles: UNIFORM_SECTION_TITLES },
  },
  {
    id: "atelier-zaitun",
    displayName: "Atelier Zaitun",
    category: "Sinematik Video",
    family: "cinematic",
    photoRequirement: "required",
    character: "Editorial sage-olive: heading serif raksasa menimpa foto, nomor section bergaris, teks rata kiri, video hero dan galeri.",
    capabilities: FULL,
    visual: { material: "kertas-krem", iconicObject: "Daun zaitun garis tipis", scene: "Cover krem, foto kanan, nama serif bertumpuk menimpa foto, label bernomor dan tombol olive.", sectionTitles: UNIFORM_SECTION_TITLES },
  },
  {
    id: "galeri-monokrom",
    displayName: "Galeri Monokrom",
    category: "Sinematik Video",
    family: "cinematic",
    photoRequirement: "required",
    character: "Galeri foto putih bersih: bingkai cetakan, carousel hero indikator garis, tanggal italic besar, video hero dan galeri.",
    capabilities: FULL,
    visual: { material: "marmer", iconicObject: "Bingkai foto galeri", scene: "Cover putih, foto bingkai galeri, nama dan tanggal italic besar, tombol hitam pill, carousel hero auto-geser.", sectionTitles: UNIFORM_SECTION_TITLES },
  },
  {
    id: "panggung-noir",
    displayName: "Panggung Noir",
    category: "Sinematik Video",
    family: "cinematic",
    photoRequirement: "required",
    character: "Panggung sinema hitam: ampersand raksasa pudar, script putih blur-to-sharp, divider diagonal, form garis bawah perak, video hero dan galeri.",
    capabilities: FULL,
    visual: { material: "velvet", iconicObject: "Ampersand raksasa pudar", scene: "Cover hitam, ampersand memudar masuk, nama script blur-to-sharp, foto terungkap diagonal, tombol pill putih.", sectionTitles: UNIFORM_SECTION_TITLES },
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
  // Tanpa Foto (Rp 99.000): 2 template khusus tanpa foto wajah.
  "monogram-sakinah": "standard",
  "ilustrasi-berdua": "standard",
  // Favorit (Rp 149.000): 15 template berfoto adat & modern.
  v1: "premium",
  "priangan-teduh": "premium",
  "pastel-seoul": "premium",
  "terakota-rustic": "premium",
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
  // Premium (Rp 249.000): 10 template sinematik Signature.
  v4: "signature",
  "lengkung-krem": "signature",
  "kelabu-bokeh": "signature",
  "atelier-zaitun": "signature",
  "galeri-monokrom": "signature",
  "panggung-noir": "signature",
  "taman-sage": "signature",
  "noir-sinematik": "signature",
  "beludru-burgundy": "signature",
  "taman-kaca": "signature",
};

export const TEMPLATE_TIER_LABEL: Record<TemplateTier, string> = {
  standard: "Tanpa Foto",
  premium: "Favorit",
  signature: "Premium",
};

export const TEMPLATE_TIER_SLUG: Record<TemplateTier, string> = {
  standard: "tanpa-foto",
  premium: "favorit",
  signature: "premium",
};

export function parseTemplateTierSlug(slug: string | null | undefined): TemplateTier | null {
  const normalized = slug?.trim().toLowerCase();
  if (normalized === "tanpa-foto" || normalized === "standard") return "standard";
  if (normalized === "favorit") return "premium";
  if (normalized === "premium" || normalized === "signature") return "signature";
  return null;
}

/** Paket terendah yang membuka tier ini (copy katalog/form/entitlement). */
export const TEMPLATE_TIER_MINIMUM_PLAN: Record<TemplateTier, string> = {
  standard: "Tanpa Foto (Rp 99.000) atau semua akun vendor",
  premium: "Favorit (Rp 149.000) atau vendor Starter",
  signature: "Premium (Rp 249.000) atau vendor Silver",
};

export const CATALOG_CATEGORIES = [
  "Minimalis",
  "Adat",
  "Mewah",
  "Sinematik Video",
] as const;

export type CatalogCategory = (typeof CATALOG_CATEGORIES)[number];

export type CatalogCategoryPriceEntry = {
  price: number;
  compareAt: number;
  discountPercent: number;
};

export type CatalogCategoryPrices = Record<CatalogCategory, CatalogCategoryPriceEntry>;

/**
 * Harga seragam per chip kategori katalog:
 * - Minimalis: Rp99.000 (diskon 20%, coret Rp124.000)
 * - Adat: Rp149.000 (diskon 25%, coret Rp199.000)
 * - Mewah: Rp199.000 (diskon 30%, coret Rp285.000)
 * - Sinematik Video (V1, V4 & 5 tema sinematik baru): Rp249.000 (diskon 40%, coret Rp415.000)
 */
export const CATALOG_CATEGORY_PRICE: CatalogCategoryPrices = {
  Minimalis: { price: 99000, compareAt: 124000, discountPercent: 20 },
  Adat: { price: 149000, compareAt: 199000, discountPercent: 25 },
  Mewah: { price: 199000, compareAt: 285000, discountPercent: 30 },
  "Sinematik Video": { price: 249000, compareAt: 415000, discountPercent: 40 },
};

export function isCatalogCategory(value: unknown): value is CatalogCategory {
  return typeof value === "string" && (CATALOG_CATEGORIES as readonly string[]).includes(value);
}

/** Kategori katalog efektif: mengutamakan pilihan CMS lalu fallback registry. */
export function resolveTemplateCategory(tpl: {
  version: string;
  category?: string | null;
}): CatalogCategory {
  if (isCatalogCategory(tpl.category)) return tpl.category;
  const metaCategory = getTemplateMeta(tpl.version)?.category;
  return isCatalogCategory(metaCategory) ? metaCategory : CATALOG_CATEGORIES[0];
}

/**
 * Hitung harga coret otomatis dari harga jual dan persen diskon,
 * lalu dibulatkan (digenapkan) ke kelipatan Rp1.000 ke atas.
 */
export function computeRoundedCompareAt(
  price: number,
  discountPercent: number
): number {
  if (!Number.isFinite(price) || price <= 0) return 0;
  if (!Number.isFinite(discountPercent) || discountPercent <= 0 || discountPercent >= 100) {
    return 0;
  }
  const raw = price / (1 - discountPercent / 100);
  return Math.min(50_000_000, Math.ceil(raw / 1000) * 1000);
}

export function templateCatalogPrice(id: string): {
  price: number;
  compareAt: number;
  discountPercent: number;
} {
  const category = getTemplateMeta(id)?.category;
  if (isCatalogCategory(category)) return CATALOG_CATEGORY_PRICE[category];
  return CATALOG_CATEGORY_PRICE.Minimalis;
}

export function templateSupportsNoPhoto(meta: TemplateMeta | string): boolean {
  const m = typeof meta === "string" ? getTemplateMeta(meta) : meta;
  return Boolean(m && m.photoRequirement !== "required");
}

export function templateSupportsPhoto(meta: TemplateMeta | string): boolean {
  const m = typeof meta === "string" ? getTemplateMeta(meta) : meta;
  return Boolean(m && m.photoRequirement !== "none");
}

export function parseCatalogCategoryQuery(raw: string | null | undefined): {
  category?: CatalogCategory;
  photoMode?: "all" | "with-photo" | "no-photo";
} {
  const val = raw?.trim();
  if (!val) return {};
  if (isCatalogCategory(val)) return { category: val };
  const lower = val.toLowerCase();
  if (lower === "tanpa foto" || lower === "tanpa-foto") {
    return { photoMode: "no-photo" };
  }
  if (lower === "adat") {
    return { category: "Adat" };
  }
  if (
    lower === "minimalis" ||
    lower === "minimalis & ilustrasi" ||
    lower === "islami & syar'i" ||
    lower === "vintage"
  ) {
    return { category: "Minimalis" };
  }
  if (
    lower === "mewah" ||
    lower === "modern" ||
    lower === "floral" ||
    lower === "luxury" ||
    lower === "nature" ||
    lower === "pemberkatan" ||
    lower === "modern, floral & luxury"
  ) {
    return { category: "Mewah" };
  }
  if (lower === "klasik" || lower === "sinematik video") {
    return { category: "Sinematik Video" };
  }
  return {};
}

/**
 * Harga tampil di kartu katalog per tier: harga paket terendah yang
 * membuka tier itu (Sederhana/Favorit/Premium), dengan harga coret
 * menyesuaikan besaran diskon bertingkat (semakin murah semakin kecil).
 */
export const TEMPLATE_TIER_PRICE: Record<
  TemplateTier,
  { price: number; compareAt: number; discountPercent: number }
> = {
  standard: { price: 99000, compareAt: 124000, discountPercent: 20 },
  premium: { price: 149000, compareAt: 199000, discountPercent: 25 },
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
 * Tag katalog sebuah template: kategori utamanya (4 kategori katalog)
 * ditambah penanda "Tanpa Foto" untuk desain khusus tanpa foto wajah.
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
