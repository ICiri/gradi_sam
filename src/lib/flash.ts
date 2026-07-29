import { readRawCookie } from "@/lib/cookie-consent";

/**
 * One shot message handed from a server action to the next page render.
 * Stored in a short lived, non httpOnly cookie so the client component can show
 * it once and delete it. Never put anything sensitive in here.
 */

export const FLASH_COOKIE_NAME = "rentbuild-flash";
export const FLASH_MAX_AGE_SECONDS = 60;

/**
 * Once a flash has been seen in this page load we keep showing it even after the
 * cookie is deleted, otherwise a router refresh would wipe the message mid view.
 * Browser only: on the server this stays untouched so nothing leaks between
 * requests.
 */
let sticky: string | null = null;

export function readFlashSnapshot(): string | null {
  if (typeof document === "undefined") return null;
  const raw = readRawCookie(FLASH_COOKIE_NAME);
  if (raw) {
    try {
      sticky = decodeURIComponent(raw);
    } catch {
      sticky = raw;
    }
  }
  return sticky;
}

/** Server and hydration snapshot: the cookie is not readable there. */
export function flashServerSnapshot(): string | null {
  return null;
}

/** The cookie only changes across navigations, there is no event to listen to. */
export function subscribeFlash(): () => void {
  return () => {};
}

export function clearFlashCookie(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${FLASH_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
}
