/**
 * Shared invitation document type — the shape of `invitations.content`.
 *
 * Historically every template file re-declared this interface, so adding a
 * field meant editing four copies that could silently drift. New templates
 * (registry foundation, see lib/templates.ts) import this single definition.
 * Legacy TemplateV1–V4 keep their local copies for now and are migrated
 * later; the shapes are identical, including story title/year.
 */

export interface InvitationPerson {
  shortName: string;
  fullName: string;
  label?: string;
  parents: { father: string; mother: string };
  instagram: { username: string; url: string };
  photo: string;
}

export interface InvitationPayment {
  id: string;
  bank: string;
  holderName: string;
  accountNumber?: string;
  isQris?: boolean;
  isAddress?: boolean;
  address?: string;
  images?: {
    qrisImage?: string;
    chipImage?: string;
    logo?: string;
    logoLeft?: string;
  };
}

/**
 * Guest dress-code guidance shown as a colour palette + note beside the
 * mini calendar. `colors` holds CSS hex values (e.g. "#175c46") chosen in
 * the admin form; the engine renders a swatch per valid hex and hides the
 * whole dress-code block when both fields are empty/absent.
 */
export interface InvitationDressCode {
  colors?: string[];
  note?: string;
}

export interface InvitationData {
  dressCode?: InvitationDressCode;
  couple: {
    bride: InvitationPerson;
    groom: InvitationPerson;
  };
  event: {
    /** "YYYY-MM-DD" — machine date for countdown (anchored to akad WIB). */
    date: string;
    displayDate: string;
    day: string;
    locationName: string;
    locationCity: string;
    mapsUrl: string;
    akad: { time: string };
    resepsi: { time: string };
    livestream: { time: string; url: string };
  };
  media: {
    music: string;
    heroVideo: string;
    logo: string;
    openingPhoto?: string;
    galleryVideo: string;
    paymentLogoLeft?: string;
    qrBannerPhoto?: string;
    quote?: { text: string; ref: string; background?: string };
    greetingText?: string;
    introText?: string;
    ogImage?: string;
    story: { src: string; subtitle: string; title?: string; year?: string }[];
    gallery: { src: string; isLandscape: boolean }[];
  };
  payment: InvitationPayment[];
}

/** Prop contract every template component implements (legacy and new). */
export interface TemplateProps {
  data: InvitationData;
  slug: string;
  /**
   * Preview surfaces (admin realtime preview, static catalog): no real
   * guest fetch/submit, music never starts, no body scroll-lock, cover
   * controlled from outside via previewOpened.
   */
  preview?: boolean;
  /**
   * Public catalog demo: still preview-safe (no fetch/submit/music,
   * fictional data) but the opening animation really plays and the
   * cover stays locked until Buka Undangan, like the guest surface.
   * Catalog cards and admin preview never set this — they stay static.
   */
  demo?: boolean;
  previewOpened?: boolean;
  onPreviewOpenedChange?: (opened: boolean) => void;
}
