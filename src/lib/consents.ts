/**
 * Consent catalogue and the append only consent log builder.
 *
 * user_consents is never updated: every choice, including a withdrawal, is a
 * new row. This module is pure so both the forms (client) and the server
 * actions can use it, and so it can be unit tested.
 */

export type ConsentType =
  | "terms"
  | "privacy"
  | "newsletter"
  | "marketing_email"
  | "marketing_sms"
  | "third_party"
  | "analytics_cookies"
  | "marketing_cookies";

/** Version of the legal texts the user actually saw. Bump when texts change. */
export const CONSENT_TEXT_VERSION = "v1-2026-07";

export type ConsentDefinition = {
  type: ConsentType;
  /** Label next to the checkbox. */
  label: string;
  /** Short honest explanation of what the user agrees to. */
  description: string;
  /** Required consents block the registration submit. */
  required: boolean;
  link?: { href: string; label: string };
};

export const TERMS_CONSENT: ConsentDefinition = {
  type: "terms",
  label: "Prihvaćam Uvjete korištenja",
  description:
    "Pravila korištenja RentBuild platforme, prava i obveze korisnika i najmodavaca.",
  required: true,
  link: { href: "/uvjeti", label: "Uvjeti korištenja" },
};

export const PRIVACY_CONSENT: ConsentDefinition = {
  type: "privacy",
  label: "Potvrđujem da sam pročitao/la Politiku privatnosti",
  description:
    "Objašnjava koje podatke obrađujemo, zašto, koliko dugo i koja su vaša prava.",
  required: true,
  link: { href: "/privatnost", label: "Politika privatnosti" },
};

export const NEWSLETTER_CONSENT: ConsentDefinition = {
  type: "newsletter",
  label: "Želim primati RentBuild newsletter",
  description:
    "Mjesečna e-pošta s novom opremom na platformi i savjetima za najam. Odjava je moguća u svakom trenutku.",
  required: false,
};

export const MARKETING_EMAIL_CONSENT: ConsentDefinition = {
  type: "marketing_email",
  label: "Želim primati promocije i popuste e-poštom",
  description:
    "Ponude najmodavaca i sezonski popusti. Ne uključuje e-poštu vezanu za vaše rezervacije, tu poruku dobivate uvijek.",
  required: false,
};

export const THIRD_PARTY_CONSENT: ConsentDefinition = {
  type: "third_party",
  label: "Dopuštam dijeljenje mojih podataka partnerima za dodatne ponude",
  description:
    "Ime i kontakt smijemo podijeliti s provjerenim partnerima (osiguranje, prijevoz opreme) kako bi vam poslali ponudu. Bez ove privole podaci ostaju samo kod nas.",
  required: false,
};

/** Consents shown on both registration forms, in display order. */
export const REGISTRATION_CONSENTS: ConsentDefinition[] = [
  TERMS_CONSENT,
  PRIVACY_CONSENT,
  NEWSLETTER_CONSENT,
  MARKETING_EMAIL_CONSENT,
  THIRD_PARTY_CONSENT,
];

export const REQUIRED_CONSENT_TYPES = REGISTRATION_CONSENTS.filter(
  (c) => c.required,
).map((c) => c.type);

export const OPTIONAL_CONSENT_TYPES = REGISTRATION_CONSENTS.filter(
  (c) => !c.required,
).map((c) => c.type);

export type ConsentChoices = Partial<Record<ConsentType, boolean>>;

/** Shape inserted into user_consents. */
export type ConsentRow = {
  userId: string;
  consentType: ConsentType;
  textVersion: string;
  accepted: boolean;
  acceptedAt: Date;
  withdrawnAt: Date | null;
  ipAddress: string | null;
};

/**
 * Builds one row per consent that was shown to the user, accepted true or
 * false exactly as chosen. A consent that was never accepted is not a
 * withdrawal, so withdrawnAt stays null.
 */
export function buildConsentRows(
  choices: ConsentChoices,
  options: {
    userId: string;
    ipAddress?: string | null;
    now?: Date;
    types?: ConsentType[];
    textVersion?: string;
  },
): ConsentRow[] {
  const now = options.now ?? new Date();
  const types = options.types ?? REGISTRATION_CONSENTS.map((c) => c.type);
  return types.map((type) => ({
    userId: options.userId,
    consentType: type,
    textVersion: options.textVersion ?? CONSENT_TEXT_VERSION,
    accepted: choices[type] === true,
    acceptedAt: now,
    withdrawnAt: null,
    ipAddress: options.ipAddress ?? null,
  }));
}

/**
 * Row for a single change made from the account page. Withdrawing a consent
 * writes accepted false with withdrawnAt set; old rows are left untouched.
 */
export function buildConsentChangeRow(
  type: ConsentType,
  accepted: boolean,
  options: { userId: string; ipAddress?: string | null; now?: Date; textVersion?: string },
): ConsentRow {
  const now = options.now ?? new Date();
  return {
    userId: options.userId,
    consentType: type,
    textVersion: options.textVersion ?? CONSENT_TEXT_VERSION,
    accepted,
    acceptedAt: now,
    withdrawnAt: accepted ? null : now,
    ipAddress: options.ipAddress ?? null,
  };
}

export type ConsentLogEntry = {
  consentType: ConsentType;
  accepted: boolean;
  acceptedAt: Date | string;
  textVersion?: string;
};

export type ConsentState = {
  accepted: boolean;
  at: Date | null;
  textVersion?: string;
};

/**
 * Latest row wins. Entries may arrive in any order; ties keep the entry that
 * appears first, which matches an "order by accepted_at desc" query.
 */
export function latestConsentState(
  entries: ConsentLogEntry[],
): Partial<Record<ConsentType, ConsentState>> {
  const sorted = [...entries]
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => {
      const diff = timeOf(b.entry.acceptedAt) - timeOf(a.entry.acceptedAt);
      return diff !== 0 ? diff : a.index - b.index;
    });

  const state: Partial<Record<ConsentType, ConsentState>> = {};
  for (const { entry } of sorted) {
    if (state[entry.consentType]) continue;
    state[entry.consentType] = {
      accepted: entry.accepted,
      at: entry.acceptedAt ? new Date(entry.acceptedAt) : null,
      textVersion: entry.textVersion,
    };
  }
  return state;
}

export function isConsentAccepted(
  state: Partial<Record<ConsentType, ConsentState>>,
  type: ConsentType,
): boolean {
  return state[type]?.accepted === true;
}

function timeOf(value: Date | string): number {
  return value instanceof Date ? value.getTime() : new Date(value).getTime();
}
