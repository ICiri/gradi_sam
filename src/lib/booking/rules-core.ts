/**
 * PURE, client safe half of availability rule handling. No database import, so
 * the booking panel can resolve the same working hours the server enforces.
 *
 * Server code should import from "./rules" instead, which re-exports all of
 * this plus loadRulesForEquipment.
 *
 * Rule semantics (availability_rules in src/db/schema.ts):
 *   weekday            0 = Sunday .. 6 = Saturday, null = applies to all days
 *   opensAt / closesAt "HH:mm" local Europe/Zagreb, null = whole day
 *   minDurationMinutes / maxDurationMinutes  null = no limit
 *   bufferMinutes      dead time kept free on BOTH sides of a reservation
 *
 * The most specific rule wins WHOLESALE: a weekday rule replaces the
 * null-weekday default rule completely, it does not merge field by field.
 * Merging would mean guessing intent, and bufferMinutes is NOT NULL DEFAULT 0
 * so there is no way to tell "not set" from "set to zero".
 */
import { formatInTimeZone } from "date-fns-tz";
import { APP_TZ } from "@/lib/format";
import {
  dayKeyFromNumber,
  dayNumberFromKey,
  formatQuantity,
  localDayKey,
  localDayStart,
  type PricingUnit,
} from "./price";

export const DEFAULT_OPENS_AT = "07:00";
export const DEFAULT_CLOSES_AT = "17:00";
export const MINUTES_PER_DAY = 1440;
/** Nobody needs more than a day of dead time; keeps bad config from nuking a month. */
export const MAX_BUFFER_MINUTES = MINUTES_PER_DAY;

/** The rule fields the engine actually reads. Row ids stay on the server. */
export type DayRule = {
  weekday: number | null;
  opensAt: string | null;
  closesAt: string | null;
  minDurationMinutes: number | null;
  maxDurationMinutes: number | null;
  bufferMinutes: number;
};

export type DayWindow = {
  dayKey: string;
  /** 0 = Sunday .. 6 = Saturday, matching the schema comment. */
  weekday: number;
  /** Wall clock minutes from local midnight. */
  opensMinutes: number;
  closesMinutes: number;
  opensAt: string;
  closesAt: string;
  minDurationMinutes: number | null;
  maxDurationMinutes: number | null;
  bufferMinutes: number;
  /** Which rule produced this window. */
  source: "weekday" | "default" | "fallback";
  /** True when no whole hour fits, e.g. a closed weekday or broken config. */
  closed: boolean;
};

export type DurationLimits = {
  minQuantity: number;
  maxQuantity: number | null;
};

export type RuleViolationCode =
  | "closed"
  | "outside_window"
  | "crosses_midnight"
  | "min_duration"
  | "max_duration";

export type RuleViolation = {
  code: RuleViolationCode;
  message: string;
};

// ---------------------------------------------------------------------------
// Time parsing
// ---------------------------------------------------------------------------

/** "07:30" -> 450. Anything unparseable returns null, which reads as "not set". */
export function parseHhMm(value: string | null | undefined): number | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(value.trim());
  if (!match) return null;
  const total = Number(match[1]) * 60 + Number(match[2]);
  if (total > MINUTES_PER_DAY) return null;
  return total;
}

export function formatHhMm(minutes: number): string {
  const clamped = Math.max(0, Math.min(MINUTES_PER_DAY, Math.round(minutes)));
  const hours = Math.floor(clamped / 60);
  return `${String(hours).padStart(2, "0")}:${String(clamped % 60).padStart(2, "0")}`;
}

/** 0 = Sunday .. 6 = Saturday. Day number 0 (1970-01-01) was a Thursday (4). */
export function weekdayOfDayKey(dayKey: string): number {
  return (((dayNumberFromKey(dayKey) + 4) % 7) + 7) % 7;
}

/** Wall clock minutes from local midnight for an instant. */
export function wallMinutes(instant: Date, tz: string = APP_TZ): number {
  const [hours, minutes] = formatInTimeZone(instant, tz, "HH:mm").split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * Minutes from local midnight of dayKey, reporting the next local midnight as
 * 1440 instead of 0 so a window that runs to end of day compares correctly.
 */
export function endMinutesWithinDay(
  endAt: Date,
  dayKey: string,
  tz: string = APP_TZ,
): number {
  const nextMidnight = localDayStart(dayKeyFromNumber(dayNumberFromKey(dayKey) + 1), tz);
  if (endAt.getTime() >= nextMidnight.getTime()) return MINUTES_PER_DAY;
  return wallMinutes(endAt, tz);
}

function normalizeBuffer(value: unknown): number {
  const numeric = typeof value === "number" && Number.isFinite(value) ? Math.floor(value) : 0;
  return Math.max(0, Math.min(MAX_BUFFER_MINUTES, numeric));
}

function normalizeDuration(value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
  return Math.floor(value);
}

// ---------------------------------------------------------------------------
// Resolution
// ---------------------------------------------------------------------------

/**
 * The rule in force for one local calendar day. Needs no timezone: the day key
 * already identifies the local day and the rule times are wall clock strings.
 *
 * A weekday match beats the null-weekday default; with no rules at all we fall
 * back to 07:00 to 17:00. Ties within the same specificity go to the first rule
 * in the array, and loadRulesForEquipment orders by id so that is stable.
 */
export function resolveDayWindow(rules: readonly DayRule[], dayKey: string): DayWindow {
  const weekday = weekdayOfDayKey(dayKey);
  const list = Array.isArray(rules) ? rules : [];

  const weekdayRule = list.find((rule) => rule.weekday === weekday);
  const defaultRule = weekdayRule ? undefined : list.find((rule) => rule.weekday === null);
  const rule = weekdayRule ?? defaultRule;

  const source: DayWindow["source"] = weekdayRule ? "weekday" : defaultRule ? "default" : "fallback";

  // A rule with a null time means "whole day"; no rule at all means the default
  // working hours.
  const opensMinutes = rule
    ? (parseHhMm(rule.opensAt) ?? 0)
    : (parseHhMm(DEFAULT_OPENS_AT) ?? 420);
  const rawCloses = rule
    ? (parseHhMm(rule.closesAt) ?? MINUTES_PER_DAY)
    : (parseHhMm(DEFAULT_CLOSES_AT) ?? 1020);

  // Backwards or equal times mean the equipment simply is not issued that day.
  const closesMinutes = rawCloses > opensMinutes ? rawCloses : opensMinutes;

  const window: DayWindow = {
    dayKey,
    weekday,
    opensMinutes,
    closesMinutes,
    opensAt: formatHhMm(opensMinutes),
    closesAt: formatHhMm(closesMinutes),
    minDurationMinutes: rule ? normalizeDuration(rule.minDurationMinutes) : null,
    maxDurationMinutes: rule ? normalizeDuration(rule.maxDurationMinutes) : null,
    bufferMinutes: rule ? normalizeBuffer(rule.bufferMinutes) : 0,
    source,
    closed: false,
  };

  window.closed = slotHoursForWindow(window).length === 0;
  return window;
}

/** First slot start hour and exclusive last end hour that fit inside the window. */
export function slotBoundsForWindow(window: DayWindow): {
  firstHour: number;
  lastEndHour: number;
} {
  const firstHour = Math.ceil(window.opensMinutes / 60);
  const lastEndHour = Math.floor(window.closesMinutes / 60);
  return { firstHour, lastEndHour: Math.max(firstHour, lastEndHour) };
}

/** Whole hour slot start hours that fit inside the window, e.g. [8, 9, 10]. */
export function slotHoursForWindow(window: DayWindow): number[] {
  const { firstHour, lastEndHour } = slotBoundsForWindow(window);
  const slots: number[] = [];
  for (let hour = firstHour; hour < lastEndHour; hour += 1) slots.push(hour);
  return slots;
}

/**
 * Duration limits expressed in billing units. Day priced equipment converts
 * minutes to whole days; a max below the min is treated as no max, because a
 * contradictory pair should not lock the machine out entirely.
 */
export function resolveDurationLimits(window: DayWindow, unit: PricingUnit): DurationLimits {
  const perUnit = unit === "day" ? MINUTES_PER_DAY : 60;

  const minQuantity = window.minDurationMinutes
    ? Math.max(1, Math.ceil(window.minDurationMinutes / perUnit))
    : 1;

  let maxQuantity: number | null = null;
  if (window.maxDurationMinutes) {
    const raw = Math.floor(window.maxDurationMinutes / perUnit);
    maxQuantity = raw >= minQuantity ? raw : null;
  }

  return { minQuantity, maxQuantity };
}

/** The buffer that applies to a reservation, taken from its local start day. */
export function bufferForInstant(
  rules: readonly DayRule[],
  instant: Date,
  tz: string = APP_TZ,
): number {
  return resolveDayWindow(rules, localDayKey(instant, tz)).bufferMinutes;
}

/**
 * Grow a busy window by the buffer on both sides. This is what makes a gap
 * between rentals visible in the calendar.
 */
export function inflateBusyRanges<T extends { startAt: Date; endAt: Date }>(
  ranges: readonly T[],
  rules: readonly DayRule[],
  tz: string = APP_TZ,
): Array<{ startAt: Date; endAt: Date }> {
  return ranges.map((range) => {
    const bufferMs = bufferForInstant(rules, range.startAt, tz) * 60_000;
    if (bufferMs === 0) return { startAt: range.startAt, endAt: range.endAt };
    return {
      startAt: new Date(range.startAt.getTime() - bufferMs),
      endAt: new Date(range.endAt.getTime() + bufferMs),
    };
  });
}

/** Largest buffer configured anywhere in the rule set, in minutes. */
export function maxBufferMinutes(rules: readonly DayRule[]): number {
  let largest = 0;
  for (const rule of rules) {
    const buffer = normalizeBuffer(rule.bufferMinutes);
    if (buffer > largest) largest = buffer;
  }
  return largest;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

/**
 * Check a requested window against the rules. Returns null when it is allowed.
 * Used by the panel (to disable the button) and by createReservationTx (to
 * refuse a bypassed client).
 */
export function checkAgainstRules(
  input: {
    rules: readonly DayRule[];
    pricingUnit: PricingUnit;
    startAt: Date;
    endAt: Date;
    quantity: number;
  },
  tz: string = APP_TZ,
): RuleViolation | null {
  const { rules, pricingUnit, startAt, endAt, quantity } = input;
  const startDayKey = localDayKey(startAt, tz);
  const window = resolveDayWindow(rules, startDayKey);

  if (pricingUnit === "hour") {
    const nextMidnight = localDayStart(
      dayKeyFromNumber(dayNumberFromKey(startDayKey) + 1),
      tz,
    );
    if (endAt.getTime() > nextMidnight.getTime()) {
      return {
        code: "crosses_midnight",
        message: "Najam po satu mora početi i završiti istog dana.",
      };
    }
    if (window.closed) {
      return { code: "closed", message: "Tog dana oprema nije dostupna za najam." };
    }

    const startMinutes = wallMinutes(startAt, tz);
    const endMinutes = endMinutesWithinDay(endAt, startDayKey, tz);
    if (startMinutes < window.opensMinutes || endMinutes > window.closesMinutes) {
      return {
        code: "outside_window",
        message: `Najam je moguć od ${window.opensAt} do ${window.closesAt}.`,
      };
    }
  }

  const limits = resolveDurationLimits(window, pricingUnit);
  if (quantity < limits.minQuantity) {
    return {
      code: "min_duration",
      message: `Najkraći najam je ${formatQuantity(limits.minQuantity, pricingUnit)}.`,
    };
  }
  if (limits.maxQuantity !== null && quantity > limits.maxQuantity) {
    return {
      code: "max_duration",
      message: `Najdulji najam je ${formatQuantity(limits.maxQuantity, pricingUnit)}.`,
    };
  }

  return null;
}
