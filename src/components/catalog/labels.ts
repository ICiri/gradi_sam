// Croatian label helpers for the catalog UI.

import type { PricingUnit } from "./queries";

/** "Po satu" / "Po danu" badge text. */
export function pricingUnitLabel(unit: PricingUnit): string {
  return unit === "hour" ? "Po satu" : "Po danu";
}

/** "po satu" / "po danu" in running text. */
export function pricingUnitPhrase(unit: PricingUnit): string {
  return unit === "hour" ? "po satu" : "po danu";
}

/** Croatian plural for machines: 1 stroj, 2 stroja, 5 strojeva. */
export function machineCountLabel(count: number): string {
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
