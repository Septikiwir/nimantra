/**
 * Pustaka preset tradisi & 6 agama resmi Indonesia (+ opsi Universal/Netral)
 * untuk salam pembuka, pengantar undangan, kutipan kitab suci, judul acara,
 * serta template pesan WhatsApp.
 *
 * Modul murni (tanpa impor React/DOM) agar dapat dipakai bersama oleh form admin,
 * komponen template publik, API route, dan unit test Node.
 */

export type ReligionKey =
  | "islam"
  | "kristen"
  | "katolik"
  | "hindu"
  | "buddha"
  | "khonghucu"
  | "universal";

export interface ReligiousQuotePreset {
  id: string;
  ref: string;
  text: string;
}

export interface ReligionPreset {
  key: ReligionKey;
  label: string;
  shortDesc: string;
  greeting: string;
  closingGreeting: string;
  intro: string;
  shareOpeningLine: string;
  ceremonyTitle: string;
  receptionTitle: string;
  panelEyebrow: string;
  previewWish: string;
  quotes: ReligiousQuotePreset[];
}

export const RELIGIOUS_PRESETS: ReligionPreset[] = [
  {
    key: "islam",
    label: "Islam",
    shortDesc: "Assalamu'alaikum, pengantar Islami, akad nikah, dan kutipan Al-Qur'an.",
    greeting: "Assalamu'alaikum Warahmatullahi Wabarakatuh",
    closingGreeting: "Wassalamu'alaikum Warahmatullahi Wabarakatuh.",
    intro:
      "Dengan memohon rahmat dan ridha Allah Subhanahu Wa Ta'ala, kami bermaksud menyelenggarakan acara pernikahan putra-putri kami:",
    shareOpeningLine: "Dengan memohon rahmat dan ridha Allah SWT,",
    ceremonyTitle: "Akad Nikah",
    receptionTitle: "Resepsi",
    panelEyebrow: "Walimatul 'Urs",
    previewWish:
      "Barakallahu lakuma, semoga menjadi keluarga sakinah, mawaddah, warahmah.",
    quotes: [
      {
        id: "ar-rum-21",
        ref: "QS. Ar-Rum: 21",
        text: "Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya, dan Dia menjadikan di antaramu rasa kasih dan sayang.",
      },
      {
        id: "adz-dzariyat-49",
        ref: "QS. Adz-Dzariyat: 49",
        text: "Dan segala sesuatu Kami ciptakan berpasang-pasangan agar kamu mengingat kebesaran Allah.",
      },
      {
        id: "al-furqan-74",
        ref: "QS. Al-Furqan: 74",
        text: "Ya Tuhan kami, anugerahkanlah kepada kami pasangan kami dan keturunan kami sebagai penyenang hati kami, dan jadikanlah kami pemimpin bagi orang-orang yang bertakwa.",
      },
      {
        id: "an-naba-8",
        ref: "QS. An-Naba: 8",
        text: "Dan Kami menciptakan kamu berpasang-pasangan.",
      },
    ],
  },
  {
    key: "kristen",
    label: "Kristen Protestan",
    shortDesc: "Shalom, pengantar kasih Kristus, pemberkatan nikah, dan ayat Alkitab.",
    greeting: "Shalom, Salam Sejahtera dalam Kasih Kristus",
    closingGreeting: "Tuhan Yesus memberkati.",
    intro:
      "Atas kasih, anugerah, dan penyertaan Tuhan Yesus Kristus, kami bermaksud mengundang Bapak/Ibu/Saudara/i untuk menghadiri pemberkatan pernikahan putra-putri kami:",
    shareOpeningLine: "Atas kasih dan penyertaan Tuhan Yesus Kristus,",
    ceremonyTitle: "Pemberkatan Nikah",
    receptionTitle: "Resepsi",
    panelEyebrow: "Pemberkatan Pernikahan",
    previewWish:
      "Selamat menempuh hidup baru, kiranya kasih Kristus senantiasa menyertai rumah tangga kalian.",
    quotes: [
      {
        id: "1-korintus-13",
        ref: "1 Korintus 13:4–7",
        text: "Kasih itu sabar; kasih itu murah hati; ia tidak cemburu. Ia tidak memegahkan diri dan tidak sombong. Kasih itu menutupi segala sesuatu, percaya segala sesuatu, mengharapkan segala sesuatu, sabar menanggung segala sesuatu.",
      },
      {
        id: "matius-19-6",
        ref: "Matius 19:6",
        text: "Demikianlah mereka bukan lagi dua, melainkan satu. Karena itu, apa yang telah dipersatukan Allah, tidak boleh diceraikan manusia.",
      },
      {
        id: "pengkhotbah-4-9",
        ref: "Pengkhotbah 4:9–10",
        text: "Berdua lebih baik dari pada seorang diri, karena mereka menerima upah yang baik dalam jerih payah mereka. Karena kalau mereka jatuh, yang seorang mengangkat temannya.",
      },
      {
        id: "kolose-3-14",
        ref: "Kolose 3:14",
        text: "Dan di atas semuanya itu: kenakanlah kasih, sebagai pengikat yang mempersatukan dan menyempurnakan.",
      },
    ],
  },
  {
    key: "katolik",
    label: "Katolik",
    shortDesc: "Salam Damai Sejahtera, Sakramen Perkawinan, dan ayat Kitab Suci Katolik.",
    greeting: "Salam Damai Sejahtera",
    closingGreeting: "Berkah Dalem, Tuhan memberkati.",
    intro:
      "Dengan memohon rahmat dan berkat Tuhan Yang Maha Kasih, kami bermaksud mengundang Bapak/Ibu/Saudara/i untuk menghadiri Sakramen Perkawinan putra-putri kami:",
    shareOpeningLine: "Dengan memohon rahmat dan berkat Tuhan Yang Maha Kasih,",
    ceremonyTitle: "Sakramen Perkawinan",
    receptionTitle: "Resepsi",
    panelEyebrow: "Sakramen Perkawinan",
    previewWish:
      "Proficiat! Semoga rahmat Tuhan senantiasa memberkati bahtera rumah tangga kalian.",
    quotes: [
      {
        id: "markus-10-8",
        ref: "Markus 10:8–9",
        text: "Sehingga keduanya itu menjadi satu daging. Demikianlah mereka bukan lagi dua, melainkan satu. Karena itu, apa yang telah dipersatukan Allah, tidak boleh diceraikan manusia.",
      },
      {
        id: "tobit-8-7",
        ref: "Tobit 8:7",
        text: "Sekarang aku mengambil saudariku ini bukan karena hawa nafsu, melainkan dalam kebenaran; perkenankanlah kami beroleh belas kasihan dan menjadi tua bersama-sama.",
      },
      {
        id: "1-yohanes-4-16",
        ref: "1 Yohanes 4:16",
        text: "Allah adalah kasih, dan barangsiapa tetap berada di dalam kasih, ia tetap berada di dalam Allah dan Allah di dalam dia.",
      },
      {
        id: "1-korintus-13-13",
        ref: "1 Korintus 13:13",
        text: "Demikianlah tinggal ketiga hal ini, yaitu iman, pengharapan dan kasih, dan yang paling besar di antaranya ialah kasih.",
      },
    ],
  },
  {
    key: "hindu",
    label: "Hindu",
    shortDesc: "Om Swastyastu, upacara Pawiwahan, dan kutipan kitab suci Weda.",
    greeting: "Om Swastyastu",
    closingGreeting: "Om Shanti Shanti Shanti Om.",
    intro:
      "Atas Asung Kertha Wara Nugraha Ida Sang Hyang Widhi Wasa / Tuhan Yang Maha Esa, kami bermaksud mengundang Bapak/Ibu/Saudara/i untuk menghadiri upacara Pawiwahan putra-putri kami:",
    shareOpeningLine:
      "Atas Asung Kertha Wara Nugraha Ida Sang Hyang Widhi Wasa,",
    ceremonyTitle: "Pawiwahan",
    receptionTitle: "Resepsi",
    panelEyebrow: "Pawiwahan",
    previewWish:
      "Rahajeng menempuh hidup baru, semoga langgeng dan berbahagia dalam dharma hingga kakek nenek.",
    quotes: [
      {
        id: "rgveda-10-85-42",
        ref: "Rgveda X.85.42",
        text: "Wahai pasangan suami istri, tinggallah di sini dan jangan pernah terpisahkan; capailah kebahagiaan hidup bersama anak cucu dengan penuh suka cita di rumah sendiri.",
      },
      {
        id: "atharvaveda-14-1-50",
        ref: "Atharvaveda XIV.1.50",
        text: "Semoga pikiranmu bersatu, hatimu menyatu, dan langkahmu seiring dalam dharma sepanjang perjalanan hidup berumah tangga.",
      },
      {
        id: "manawa-9-101",
        ref: "Manawa Dharmasastra IX.101–102",
        text: "Hendaknya kesetiaan timbal balik berlangsung hingga akhir hayat; itulah kewajiban utama antara suami dan istri yang dipersatukan dalam dharma.",
      },
    ],
  },
  {
    key: "buddha",
    label: "Buddha",
    shortDesc: "Namo Buddhaya, pemberkatan pernikahan, dan kutipan Tripitaka.",
    greeting: "Namo Buddhaya",
    closingGreeting: "Sabbe Satta Bhavantu Sukhitatta. Sadhu, Sadhu, Sadhu.",
    intro:
      "Dengan memohon berkah Tiratana dan terpujilah Sang Buddha, kami bermaksud mengundang Bapak/Ibu/Saudara/i untuk menghadiri pemberkatan pernikahan putra-putri kami:",
    shareOpeningLine: "Dengan memohon berkah Tiratana dan Sang Buddha,",
    ceremonyTitle: "Pemberkatan Pernikahan",
    receptionTitle: "Resepsi",
    panelEyebrow: "Pemberkatan Pernikahan",
    previewWish:
      "Selamat berbahagia! Semoga senantiasa hidup rukun dalam cinta kasih dan berkah Tiratana.",
    quotes: [
      {
        id: "samajivina-4-55",
        ref: "Anguttara Nikaya 4.55 (Samajivina Sutta)",
        text: "Bila suami dan istri memiliki keyakinan, kemoralan, kedermawanan, dan kebijaksanaan yang seimbang, maka mereka akan hidup berbahagia dan harmonis bersama.",
      },
      {
        id: "dhammapada-204",
        ref: "Dhammapada XV:204",
        text: "Kesehatan adalah keuntungan terbesar, kepuasan adalah kekayaan tertinggi, kepercayaan adalah sahabat terbaik, dan kebahagiaan sejati tumbuh dalam kedamaian.",
      },
      {
        id: "mangala-sutta",
        ref: "Khuddakapatha 5 (Mangala Sutta)",
        text: "Menyantuni keluarga, melindungi pasangan dan anak, serta berbuat kebajikan tanpa cela — itulah berkah utama dalam kehidupan.",
      },
    ],
  },
  {
    key: "khonghucu",
    label: "Konghucu",
    shortDesc: "Wei De Dong Tian, upacara Li Yuan, dan kutipan Sishu Wujing.",
    greeting: "Wei De Dong Tian",
    closingGreeting: "Xian You Yi De. Shanzai.",
    intro:
      "Dengan memohon bimbingan dan berkah Tian (Tuhan Yang Maha Esa) serta Nabi Kongzi, kami bermaksud mengundang Bapak/Ibu/Saudara/i untuk menghadiri upacara pernikahan putra-putri kami:",
    shareOpeningLine: "Dengan memohon berkah Tian (Tuhan Yang Maha Esa),",
    ceremonyTitle: "Upacara Li Yuan",
    receptionTitle: "Resepsi",
    panelEyebrow: "Upacara Li Yuan",
    previewWish:
      "Selamat menempuh hidup baru, semoga rukun harmonis dan senantiasa diberkahi kebajikan Tian.",
    quotes: [
      {
        id: "zhongyong-11",
        ref: "Zhongyong (Tengah Sempurna) Bab XI",
        text: "Jalan Suci orang beriman bermula dari hubungan harmonis antara suami dan istri, dan puncak kebajikan-Nya memancar menerangi langit dan bumi.",
      },
      {
        id: "shijing-guanju",
        ref: "Shi Jing — Guan Ju",
        text: "Keharmonisan suami dan istri laksana alunan kecapi dan kecapi besar yang berpadu merdu membawa kedamaian bagi seluruh keluarga.",
      },
      {
        id: "lunyu-4-25",
        ref: "Lunyu (Sabda Suci) IV:25",
        text: "Kebajikan tidak pernah berdiri sendiri; ia selalu memiliki teman dan mendatangkan keharmonisan bagi sesama.",
      },
    ],
  },
  {
    key: "universal",
    label: "Universal / Netral",
    shortDesc: "Salam sejahtera lintas tradisi, prosesi pernikahan, dan kutipan umum.",
    greeting: "Salam Sejahtera bagi Kita Semua",
    closingGreeting: "Terima kasih atas perhatian dan doa restunya.",
    intro:
      "Dengan penuh rasa syukur dan kebahagiaan, kami bermaksud mengundang Bapak/Ibu/Saudara/i untuk hadir dan memberikan doa restu pada hari pernikahan kami:",
    shareOpeningLine: "Dengan penuh rasa syukur dan kebahagiaan,",
    ceremonyTitle: "Prosesi Pernikahan",
    receptionTitle: "Resepsi",
    panelEyebrow: "Undangan Pernikahan",
    previewWish:
      "Selamat menempuh hidup baru! Semoga kebahagiaan dan cinta kasih selalu menyertai langkah kalian berdua.",
    quotes: [
      {
        id: "universal-dua-jiwa",
        ref: "—",
        text: "Dua jiwa dengan satu tujuan, saling menjaga dalam suka dan duka, menua bersama dalam kasih sayang yang tulus.",
      },
      {
        id: "universal-kahlil",
        ref: "Kahlil Gibran",
        text: "Cinta tidak memiliki atau dimiliki, sebab cinta itu sendiri telah cukup untuk melengkapi setiap langkah kebersamaan.",
      },
    ],
  },
];

export const RELIGIOUS_PRESET_MAP: Record<ReligionKey, ReligionPreset> =
  Object.fromEntries(RELIGIOUS_PRESETS.map((item) => [item.key, item])) as Record<
    ReligionKey,
    ReligionPreset
  >;

export function isReligionKey(value: unknown): value is ReligionKey {
  return typeof value === "string" && value in RELIGIOUS_PRESET_MAP;
}

export function getReligionPreset(value?: unknown): ReligionPreset | null {
  return isReligionKey(value) ? RELIGIOUS_PRESET_MAP[value] : null;
}

export interface ResolvableInvitationInput {
  event?: {
    coverEyebrow?: string;
    akad?: { title?: string };
    resepsi?: { title?: string };
  };
  media?: {
    religion?: string;
    greetingText?: string;
    introText?: string;
    quote?: { text?: string; ref?: string };
  };
}

export interface ThemeCopyFallback {
  coverEyebrow?: string;
  eventTitles?: [string, string];
  greeting?: string;
  intro?: string;
  quote?: string;
  quoteRef?: string;
}

export interface ResolvedInvitationCopy {
  religion: ReligionKey | null;
  greeting: string;
  intro: string;
  quoteText: string;
  quoteRef: string;
  eventTitles: [string, string];
  coverEyebrow?: string;
  panelKind?: string;
  previewWish: string;
}

const clean = (v?: string | null): string => (typeof v === "string" ? v.trim() : "");

/**
 * Resolusi satu pintu untuk seluruh template (V1, V4, InvitationEngine, preview):
 * 1. Teks yang diisi manual di form admin selalu menang.
 * 2. Bila field teks kosong dan `media.religion` dipilih, pakai preset agama.
 * 3. Bila `media.religion` belum dipilih (data undangan lama / demo bawaan),
 *    pertahankan fallback khas template (`themeFallback`) lalu default Islam legacy.
 */
export function resolveInvitationCopy(
  data: ResolvableInvitationInput | null | undefined,
  themeFallback?: ThemeCopyFallback | null
): ResolvedInvitationCopy {
  const religion = isReligionKey(data?.media?.religion)
    ? data.media.religion
    : null;
  const preset = religion ? RELIGIOUS_PRESET_MAP[religion] : null;

  const manualGreeting = clean(data?.media?.greetingText);
  const manualIntro = clean(data?.media?.introText);
  const manualQuoteText = clean(data?.media?.quote?.text);
  const manualQuoteRef = clean(data?.media?.quote?.ref);
  const manualAkadTitle = clean(data?.event?.akad?.title);
  const manualResepsiTitle = clean(data?.event?.resepsi?.title);
  const manualCoverEyebrow = clean(data?.event?.coverEyebrow);

  const islamDefault = RELIGIOUS_PRESET_MAP.islam;

  const greeting =
    manualGreeting ||
    preset?.greeting ||
    clean(themeFallback?.greeting) ||
    islamDefault.greeting;

  const intro =
    manualIntro ||
    preset?.intro ||
    clean(themeFallback?.intro) ||
    "Dengan memohon rahmat dan ridha Allah SWT, kami bermaksud menyelenggarakan pernikahan putra-putri kami.";

  const quoteText =
    manualQuoteText ||
    preset?.quotes[0]?.text ||
    clean(themeFallback?.quote) ||
    islamDefault.quotes[0].text;

  // Jangan menempelkan "QS. Ar-Rum: 21" bila operator menulis teks kutipan sendiri
  // dan memang mengosongkan kolom sumbernya.
  const quoteRef = manualQuoteRef
    ? manualQuoteRef
    : manualQuoteText
      ? ""
      : preset?.quotes[0]?.ref ||
        clean(themeFallback?.quoteRef) ||
        islamDefault.quotes[0].ref;

  const eventTitles: [string, string] = [
    manualAkadTitle ||
      preset?.ceremonyTitle ||
      clean(themeFallback?.eventTitles?.[0]) ||
      islamDefault.ceremonyTitle,
    manualResepsiTitle ||
      preset?.receptionTitle ||
      clean(themeFallback?.eventTitles?.[1]) ||
      islamDefault.receptionTitle,
  ];

  // Hanya kirim override panelKind / coverEyebrow ketika admin memang mengisi
  // `event.coverEyebrow` atau memilih `media.religion`, sehingga undangan/demo
  // tanpa pilihan agama mempertahankan label ikonik bawaan tiap scene.
  const coverEyebrow =
    manualCoverEyebrow ||
    preset?.panelEyebrow ||
    clean(themeFallback?.coverEyebrow) ||
    undefined;

  const panelKind =
    manualCoverEyebrow || preset?.panelEyebrow || undefined;

  const previewWish =
    preset?.previewWish ||
    "Selamat berbahagia, semoga cinta kasih dan kebahagiaan selalu menyertai kalian berdua.";

  return {
    religion,
    greeting,
    intro,
    quoteText,
    quoteRef,
    eventTitles,
    coverEyebrow,
    panelKind,
    previewWish,
  };
}
