import { overlapsBusy, type BusyMs } from "@/lib/booking/blocking";
import {
  dayKeyFromNumber,
  dayNumberFromKey,
  localDayKey,
  localDayStart,
  localHourStart,
} from "@/lib/booking/price";
import {
  checkAgainstRules,
  resolveDayWindow,
  resolveDurationLimits,
  slotBoundsForWindow,
  type DayRule,
} from "@/lib/booking/rules-core";

export const MAX_CATALOG_DATE_DAYS = 186;

export type CatalogDateRange = {
  fromKey: string;
  toKey: string;
  dayKeys: string[];
  from: Date;
  to: Date;
};

export type CatalogDateErrorCode =
  | "invalid"
  | "reversed"
  | "past"
  | "too_far"
  | "too_long";

export type CatalogDateParseResult =
  | { range: CatalogDateRange | null; error: null }
  | { range: null; error: { code: CatalogDateErrorCode; message: string } };

type AvailabilityInput = {
  pricingUnit: "hour" | "day";
  rules: readonly DayRule[];
  busy: readonly { startAt: Date; endAt: Date }[];
  range: CatalogDateRange;
  now?: Date;
};

function isDayKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const dayNumber = dayNumberFromKey(value);
  return Number.isFinite(dayNumber) && dayKeyFromNumber(dayNumber) === value;
}

function rangeFromKeys(fromKey: string, toKey: string): CatalogDateRange {
  const first = dayNumberFromKey(fromKey);
  const last = dayNumberFromKey(toKey);
  const dayKeys: string[] = [];
  for (let day = first; day <= last; day += 1) dayKeys.push(dayKeyFromNumber(day));

  return {
    fromKey,
    toKey,
    dayKeys,
    from: localDayStart(fromKey),
    to: localDayStart(dayKeyFromNumber(last + 1)),
  };
}

export function parseCatalogDateRange(
  pickupValue: string,
  returnValue: string,
  now: Date = new Date(),
): CatalogDateParseResult {
  const pickup = pickupValue.trim();
  const returned = returnValue.trim();
  if (!pickup && !returned) return { range: null, error: null };

  if ((pickup && !isDayKey(pickup)) || (returned && !isDayKey(returned))) {
    return {
      range: null,
      error: { code: "invalid", message: "Unesi ispravne datume preuzimanja i povrata." },
    };
  }

  const fromKey = pickup || returned;
  const toKey = returned || pickup;
  const first = dayNumberFromKey(fromKey);
  const last = dayNumberFromKey(toKey);
  const today = dayNumberFromKey(localDayKey(now));

  if (last < first) {
    return {
      range: null,
      error: { code: "reversed", message: "Datum povrata ne može biti prije preuzimanja." },
    };
  }
  if (first < today) {
    return {
      range: null,
      error: { code: "past", message: "Datum preuzimanja ne može biti u prošlosti." },
    };
  }
  if (first > today + MAX_CATALOG_DATE_DAYS || last > today + MAX_CATALOG_DATE_DAYS) {
    return {
      range: null,
      error: {
        code: "too_far",
        message: "Dostupnost možeš provjeriti najviše šest mjeseci unaprijed.",
      },
    };
  }
  if (last - first + 1 > MAX_CATALOG_DATE_DAYS) {
    return {
      range: null,
      error: {
        code: "too_long",
        message: "Odabrano razdoblje može trajati najviše šest mjeseci.",
      },
    };
  }

  return { range: rangeFromKeys(fromKey, toKey), error: null };
}

export function singleCatalogDay(dayKey: string): CatalogDateRange {
  return rangeFromKeys(dayKey, dayKey);
}

function busyMilliseconds(
  ranges: readonly { startAt: Date; endAt: Date }[],
): BusyMs[] {
  return ranges.map((range) => ({
    start: range.startAt.getTime(),
    end: range.endAt.getTime(),
  }));
}

function hasHourlySlotOnDay(
  dayKey: string,
  rules: readonly DayRule[],
  busy: BusyMs[],
  now?: Date,
): boolean {
  const window = resolveDayWindow(rules, dayKey);
  if (window.closed) return false;

  const limits = resolveDurationLimits(window, "hour");
  const { firstHour, lastEndHour } = slotBoundsForWindow(window);
  const todayKey = now ? localDayKey(now) : null;

  for (let hour = firstHour; hour + limits.minQuantity <= lastEndHour; hour += 1) {
    const startAt = localHourStart(dayKey, hour);
    const endAt = localHourStart(dayKey, hour + limits.minQuantity);
    if (todayKey === dayKey && now && startAt.getTime() < now.getTime()) continue;
    if (!overlapsBusy(startAt.getTime(), endAt.getTime(), busy)) return true;
  }

  return false;
}

export function equipmentMatchesDateRange(input: AvailabilityInput): boolean {
  const busy = busyMilliseconds(input.busy);

  if (input.pricingUnit === "hour") {
    return input.range.dayKeys.every((dayKey) =>
      hasHourlySlotOnDay(dayKey, input.rules, busy, input.now),
    );
  }

  const quantity = input.range.dayKeys.length;
  const violation = checkAgainstRules({
    rules: input.rules,
    pricingUnit: "day",
    startAt: input.range.from,
    endAt: input.range.to,
    quantity,
  });
  if (violation) return false;

  return !overlapsBusy(input.range.from.getTime(), input.range.to.getTime(), busy);
}

export function hasImmediateHourlyAvailability(input: {
  rules: readonly DayRule[];
  busy: readonly { startAt: Date; endAt: Date }[];
  now: Date;
  days?: number;
}): boolean {
  const busy = busyMilliseconds(input.busy);
  const firstDay = dayNumberFromKey(localDayKey(input.now));
  const days = input.days ?? 2;

  for (let offset = 0; offset < days; offset += 1) {
    if (
      hasHourlySlotOnDay(
        dayKeyFromNumber(firstDay + offset),
        input.rules,
        busy,
        input.now,
      )
    ) {
      return true;
    }
  }
  return false;
}
