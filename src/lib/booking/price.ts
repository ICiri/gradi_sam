/**
 * Pure quote math for RentBuild rentals. No database, no server APIs: this
 * module is imported by both the server actions and the client booking panel,
 * so the same numbers are shown to the user and written to the reservation.
 *
 * Intervals are always half open: [startAt, endAt).
 * Instants are UTC; alignment and calendar day counting happen in APP_TZ
 * (Europe/Zagreb), which is what makes DST days behave the way a renter
 * expects: the spring forward day is 23 real hours but still one rental day.
 */
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { APP_TZ } from "@/lib/format";

export const MAX_DAYS = 90;
export const MAX_HOURS = 240;
export const HOUR_MS = 3_600_000;
export const DAY_MS = 86_400_000;

/** First and last selectable hour slot start for hourly rentals (local time). */
export const HOUR_SLOT_FIRST = 7;
export const HOUR_SLOT_LAST_END = 17;

export type PricingUnit = "hour" | "day";

export type QuoteInput = {
  pricingUnit: PricingUnit;
  priceCents: number;
  depositCents: number;
  startAt: Date;
  endAt: Date;
};

export type Quote = {
  pricingUnit: PricingUnit;
  unitPriceCents: number;
  quantity: number;
  subtotalCents: number;
  depositCents: number;
  totalCents: number;
};

export type QuoteErrorCode =
  | "invalid_date"
  | "invalid_price"
  | "not_positive"
  | "unaligned_day"
  | "unaligned_hour"
  | "too_long";

export class QuoteError extends Error {
  readonly code: QuoteErrorCode;

  constructor(code: QuoteErrorCode, message: string) {
    super(message);
    this.name = "QuoteError";
    this.code = code;
  }
}

export type QuoteResult =
  | { ok: true; quote: Quote }
  | { ok: false; code: QuoteErrorCode; message: string };

// ---------------------------------------------------------------------------
// Local time helpers (Europe/Zagreb by default)
// ---------------------------------------------------------------------------

/** "2026-03-29" for the local calendar day the instant falls on. */
export function localDayKey(instant: Date, tz: string = APP_TZ): string {
  return formatInTimeZone(instant, tz, "yyyy-MM-dd");
}

/**
 * Stable integer index of the local calendar day (days since 1970-01-01).
 * Derived from the formatted y/m/d parts, so it never depends on the process
 * timezone and never drifts across DST transitions.
 */
export function localDayNumber(instant: Date, tz: string = APP_TZ): number {
  return dayNumberFromKey(localDayKey(instant, tz));
}

export function dayNumberFromKey(dayKey: string): number {
  const [y, m, d] = dayKey.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

export function dayKeyFromNumber(dayNumber: number): string {
  return new Date(dayNumber * DAY_MS).toISOString().slice(0, 10);
}

/** Instant of local midnight starting the given calendar day. */
export function localDayStart(dayKey: string, tz: string = APP_TZ): Date {
  return fromZonedTime(`${dayKey}T00:00:00.000`, tz);
}

/** Instant of the local hour slot start on the given calendar day. */
export function localHourStart(dayKey: string, hour: number, tz: string = APP_TZ): Date {
  const hh = String(hour).padStart(2, "0");
  return fromZonedTime(`${dayKey}T${hh}:00:00.000`, tz);
}

/** Local hour (0..23) the instant falls on. */
export function localHour(instant: Date, tz: string = APP_TZ): number {
  return Number(formatInTimeZone(instant, tz, "HH"));
}

export function isLocalMidnight(instant: Date, tz: string = APP_TZ): boolean {
  return formatInTimeZone(instant, tz, "HH:mm:ss.SSS") === "00:00:00.000";
}

export function isWholeLocalHour(instant: Date, tz: string = APP_TZ): boolean {
  return formatInTimeZone(instant, tz, "mm:ss.SSS") === "00:00.000";
}

// ---------------------------------------------------------------------------
// Quote
// ---------------------------------------------------------------------------

function isUsableDate(value: unknown): value is Date {
  return value instanceof Date && !Number.isNaN(value.getTime());
}

/**
 * Compute quantity and totals for a rental window. Throws QuoteError with a
 * Croatian message for anything the renter could plausibly have gotten wrong.
 */
export function calcQuote(input: QuoteInput, tz: string = APP_TZ): Quote {
  const { pricingUnit, priceCents, depositCents, startAt, endAt } = input;

  if (
    !Number.isInteger(priceCents) ||
    priceCents < 0 ||
    !Number.isInteger(depositCents) ||
    depositCents < 0
  ) {
    throw new QuoteError("invalid_price", "Neispravna cijena opreme.");
  }
  if (!isUsableDate(startAt) || !isUsableDate(endAt)) {
    throw new QuoteError("invalid_date", "Neispravan datum najma.");
  }
  if (endAt.getTime() <= startAt.getTime()) {
    throw new QuoteError("not_positive", "Kraj najma mora biti nakon početka najma.");
  }

  let quantity: number;

  if (pricingUnit === "day") {
    if (!isLocalMidnight(startAt, tz) || !isLocalMidnight(endAt, tz)) {
      throw new QuoteError(
        "unaligned_day",
        "Dnevni najam mora počinjati i završavati u ponoć po lokalnom vremenu.",
      );
    }
    quantity = localDayNumber(endAt, tz) - localDayNumber(startAt, tz);
    if (quantity < 1) {
      throw new QuoteError("not_positive", "Najam mora trajati najmanje jedan dan.");
    }
    if (quantity > MAX_DAYS) {
      throw new QuoteError("too_long", `Najam može trajati najviše ${MAX_DAYS} dana.`);
    }
  } else {
    if (!isWholeLocalHour(startAt, tz) || !isWholeLocalHour(endAt, tz)) {
      throw new QuoteError(
        "unaligned_hour",
        "Najam po satu mora počinjati i završavati na puni sat.",
      );
    }
    const ms = endAt.getTime() - startAt.getTime();
    if (ms % HOUR_MS !== 0) {
      throw new QuoteError(
        "unaligned_hour",
        "Najam po satu mora počinjati i završavati na puni sat.",
      );
    }
    quantity = ms / HOUR_MS;
    if (quantity < 1) {
      throw new QuoteError("not_positive", "Najam mora trajati najmanje jedan sat.");
    }
    if (quantity > MAX_HOURS) {
      throw new QuoteError("too_long", `Najam može trajati najviše ${MAX_HOURS} sati.`);
    }
  }

  const subtotalCents = priceCents * quantity;

  return {
    pricingUnit,
    unitPriceCents: priceCents,
    quantity,
    subtotalCents,
    depositCents,
    totalCents: subtotalCents + depositCents,
  };
}

/** Non throwing wrapper for UI code that recomputes on every click. */
export function tryCalcQuote(input: QuoteInput, tz: string = APP_TZ): QuoteResult {
  try {
    return { ok: true, quote: calcQuote(input, tz) };
  } catch (error) {
    if (error instanceof QuoteError) {
      return { ok: false, code: error.code, message: error.message };
    }
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Croatian quantity wording
// ---------------------------------------------------------------------------

export function unitLabel(quantity: number, unit: PricingUnit): string {
  const n = Math.abs(quantity);
  const mod10 = n % 10;
  const mod100 = n % 100;

  if (unit === "day") {
    return mod10 === 1 && mod100 !== 11 ? "dan" : "dana";
  }
  if (mod10 === 1 && mod100 !== 11) return "sat";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "sata";
  return "sati";
}

/** "3 dana", "1 sat", "4 sata". */
export function formatQuantity(quantity: number, unit: PricingUnit): string {
  return `${quantity} ${unitLabel(quantity, unit)}`;
}
