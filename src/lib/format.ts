export const APP_TZ = "Europe/Zagreb";

export function formatEur(cents: number): string {
  return new Intl.NumberFormat("hr-HR", {
    style: "currency",
    currency: "EUR",
  }).format(cents / 100);
}

export function formatPrice(cents: number, unit: "hour" | "day"): string {
  return `${formatEur(cents)}/${unit === "hour" ? "sat" : "dan"}`;
}
