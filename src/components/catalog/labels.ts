// Public label helpers for the catalog UI.

import type { PublicLocale } from "@/lib/i18n/public-messages";
import type { PricingUnit } from "./queries";

export function pricingUnitLabel(unit: PricingUnit, locale: PublicLocale = "hr"): string {
  if (locale === "en") return unit === "hour" ? "Per hour" : "Per day";
  return unit === "hour" ? "Po satu" : "Po danu";
}

export function pricingUnitPhrase(unit: PricingUnit, locale: PublicLocale = "hr"): string {
  if (locale === "en") return unit === "hour" ? "by the hour" : "by the day";
  return unit === "hour" ? "po satu" : "po danu";
}

export function machineCountLabel(count: number, locale: PublicLocale = "hr"): string {
  if (locale === "en") return `${count} ${count === 1 ? "machine" : "machines"}`;

  const last = count % 10;
  const lastTwo = count % 100;

  if (last === 1 && lastTwo !== 11) return `${count} stroj`;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${count} stroja`;
  return `${count} strojeva`;
}

/** URL query value <-> pricing unit. */
export function pricingUnitFromParam(value: string | undefined): PricingUnit | undefined {
  if (value === "sat") return "hour";
  if (value === "dan") return "day";
  return undefined;
}

export function pricingUnitToParam(unit: PricingUnit | undefined): string {
  if (unit === "hour") return "sat";
  if (unit === "day") return "dan";
  return "";
}
