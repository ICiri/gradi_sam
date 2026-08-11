import type { PublicLocale } from "@/lib/i18n/public-messages";

export const APP_TZ = "Europe/Zagreb";

export function formatEur(cents: number, locale: PublicLocale = "hr"): string {
  return new Intl.NumberFormat(locale === "hr" ? "hr-HR" : "en-IE", {
    style: "currency",
    currency: "EUR",
  }).format(cents / 100);
}

export function formatPrice(
  cents: number,
  unit: "hour" | "day",
  locale: PublicLocale = "hr",
): string {
  const unitLabel = locale === "hr" ? (unit === "hour" ? "sat" : "dan") : unit;
  return `${formatEur(cents, locale)}/${unitLabel}`;
}
