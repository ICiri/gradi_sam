/**
 * Pure helpers shared by the auth pages, server actions and tests.
 * No imports from the database or next/* so this module is safe in client
 * components and in plain vitest runs.
 */

/**
 * Open redirect guard for ?redirect= parameters.
 *
 * Only same origin relative paths are allowed: the value must start with a
 * single "/" and must not be a protocol relative URL ("//evil.com"), a
 * backslash trick ("/\evil.com") or contain control characters that could be
 * smuggled into a Location header. Everything else falls back.
 */
export function sanitizeRedirect(
  path: string | null | undefined,
  fallback = "/",
): string {
  if (typeof path !== "string") return fallback;
  // Control characters (CR, LF, NUL, tab ...) are never legitimate here.
  if (/[\u0000-\u001f\u007f]/.test(path)) return fallback;

  const value = path.trim();
  if (value.length === 0) return fallback;
  if (!value.startsWith("/")) return fallback;
  // "//host" and "/\host" are both treated as protocol relative by browsers.
  if (value.startsWith("//")) return fallback;
  if (value.startsWith("/\\")) return fallback;
  if (value.includes("\\")) return fallback;
  return value;
}

/** Digits only, exactly eleven of them. */
export function isOibFormat(value: string): boolean {
  return /^\d{11}$/.test(value.trim());
}

/**
 * ISO 7064 MOD 11,10 control digit used by the Croatian OIB.
 * Format is validated separately so a typo in the control digit can be shown
 * as a hint instead of a hard block.
 */
export function isOibChecksumValid(value: string): boolean {
  const oib = value.trim();
  if (!isOibFormat(oib)) return false;

  let rest = 10;
  for (let i = 0; i < 10; i += 1) {
    rest = (rest + Number(oib[i])) % 10;
    if (rest === 0) rest = 10;
    rest = (rest * 2) % 11;
  }
  const control = rest === 1 ? 0 : 11 - rest;
  return control === Number(oib[10]);
}

/** Croatian phone numbers as typed by humans: digits, spaces, +, - and (). */
export function isPlausiblePhone(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 6) return false;
  if (!/^[+0-9 ()/-]+$/.test(trimmed)) return false;
  return (trimmed.match(/\d/g) ?? []).length >= 6;
}

/** First IP from the usual proxy headers, or null when running bare. */
export function clientIpFromHeaders(headerList: Headers): string | null {
  const forwarded = headerList.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return (
    headerList.get("x-real-ip") ??
    headerList.get("cf-connecting-ip") ??
    headerList.get("x-client-ip") ??
    null
  );
}
