/**
 * Cookie consent stored in a first party "cookie-consent" cookie.
 * Pure logic plus small browser helpers, no analytics anywhere: the app does
 * not load a single third party script yet, this only records the choice so
 * future scripts can be gated on it.
 */

export const COOKIE_CONSENT_NAME = "cookie-consent";
export const COOKIE_CONSENT_VERSION = "v1-2026-07";
export const COOKIE_CONSENT_MAX_AGE = 60 * 60 * 24 * 365; // 1 godina

export type CookieCategory = "necessary" | "analytics" | "marketing";

export type CookieConsentValue = {
  version: string;
  /** Always true, the site does not work without them. */
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  /** ISO timestamp of the choice. */
  updatedAt: string;
};

export type CookieCategoryDefinition = {
  category: CookieCategory;
  title: string;
  description: string;
  /** Necessary cookies cannot be switched off. */
  locked: boolean;
};

export const COOKIE_CATEGORIES: CookieCategoryDefinition[] = [
  {
    category: "necessary",
    title: "Nužni kolačići",
    description:
      "Potrebni za prijavu, sigurnost obrasca i pamćenje vašeg odabira kolačića. Bez njih platforma ne radi.",
    locked: true,
  },
  {
    category: "analytics",
    title: "Analitički kolačići",
    description:
      "Anonimna statistika posjeta koja bi nam pomogla poboljšati pretragu opreme. Trenutno ne koristimo nijedan analitički alat, ovaj odabir čuvamo za slučaj kad ga uvedemo.",
    locked: false,
  },
  {
    category: "marketing",
    title: "Marketinški kolačići",
    description:
      "Mjerenje uspješnosti oglasa i prilagođene ponude. Trenutno ih ne postavljamo, a bez vaše privole ih nećemo ni postaviti.",
    locked: false,
  },
];

export function makeCookieConsent(
  choices: { analytics?: boolean; marketing?: boolean },
  updatedAt: string,
): CookieConsentValue {
  return {
    version: COOKIE_CONSENT_VERSION,
    necessary: true,
    analytics: choices.analytics === true,
    marketing: choices.marketing === true,
    updatedAt,
  };
}

export function serializeCookieConsent(value: CookieConsentValue): string {
  return JSON.stringify(value);
}

/**
 * Returns null for anything unusable: missing cookie, broken JSON, or a value
 * written under an older text version, in which case the banner asks again.
 */
export function parseCookieConsent(
  raw: string | null | undefined,
): CookieConsentValue | null {
  if (!raw) return null;
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    // keep the raw value, it was not percent encoded
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(decoded);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const candidate = parsed as Record<string, unknown>;
  if (candidate.version !== COOKIE_CONSENT_VERSION) return null;
  return {
    version: COOKIE_CONSENT_VERSION,
    necessary: true,
    analytics: candidate.analytics === true,
    marketing: candidate.marketing === true,
    updatedAt:
      typeof candidate.updatedAt === "string" ? candidate.updatedAt : "",
  };
}

/** Pure decision function: nužni are always allowed, the rest need a yes. */
export function consentAllows(
  value: CookieConsentValue | null,
  category: CookieCategory,
): boolean {
  if (category === "necessary") return true;
  if (!value) return false;
  return value[category] === true;
}

export function readRawCookie(
  name: string,
  cookieHeader?: string | null,
): string | null {
  const source =
    cookieHeader ?? (typeof document === "undefined" ? null : document.cookie);
  if (!source) return null;
  for (const part of source.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return null;
}

export function readCookieConsent(
  cookieHeader?: string | null,
): CookieConsentValue | null {
  return parseCookieConsent(readRawCookie(COOKIE_CONSENT_NAME, cookieHeader));
}

/**
 * Gate for future analytics or marketing scripts:
 *   if (getCookieConsent("analytics")) loadAnalytics()
 */
export function getCookieConsent(
  category: CookieCategory,
  cookieHeader?: string | null,
): boolean {
  return consentAllows(readCookieConsent(cookieHeader), category);
}

export function writeCookieConsent(value: CookieConsentValue): void {
  if (typeof document === "undefined") return;
  const parts = [
    `${COOKIE_CONSENT_NAME}=${encodeURIComponent(serializeCookieConsent(value))}`,
    "Path=/",
    `Max-Age=${COOKIE_CONSENT_MAX_AGE}`,
    "SameSite=Lax",
  ];
  if (typeof location !== "undefined" && location.protocol === "https:") {
    parts.push("Secure");
  }
  document.cookie = parts.join("; ");
  window.dispatchEvent(new Event(COOKIE_CONSENT_CHANGED_EVENT));
}

/** Custom event used by the footer link to reopen the banner. */
export const OPEN_COOKIE_SETTINGS_EVENT = "rentbuild:open-cookie-settings";
/** Fired whenever the stored choice changes, so open banners can react. */
export const COOKIE_CONSENT_CHANGED_EVENT = "rentbuild:cookie-consent-changed";

export function openCookieSettings(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT));
}

// ---------------------------------------------------------------------------
// useSyncExternalStore glue. The cookie is state that lives outside React, so
// components read it through a store instead of copying it into state inside
// an effect (which would fight hydration and the React compiler).
// ---------------------------------------------------------------------------

let cachedRaw: string | null = null;
let cachedValue: CookieConsentValue | null = null;

/** Stable snapshot: same object identity until the cookie string changes. */
export function getCookieConsentSnapshot(): CookieConsentValue | null {
  const raw = readRawCookie(COOKIE_CONSENT_NAME);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedValue = parseCookieConsent(raw);
  }
  return cachedValue;
}

/** Server and hydration snapshot: nothing is known yet. */
export function getCookieConsentServerSnapshot(): CookieConsentValue | null {
  return null;
}

export function subscribeCookieConsent(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(COOKIE_CONSENT_CHANGED_EVENT, onChange);
  return () => window.removeEventListener(COOKIE_CONSENT_CHANGED_EVENT, onChange);
}
