/**
 * Turns busy windows from /api/availability into the day keys and hour slots
 * the calendar must grey out. Pure and client safe.
 */
import { APP_TZ } from "@/lib/format";
import {
  dayKeyFromNumber,
  HOUR_SLOT_FIRST,
  HOUR_SLOT_LAST_END,
  localDayNumber,
  localHourStart,
} from "./price";

/** Wire shape of the availability endpoint. */
export type BusyIso = { start: string; end: string };
/** Same window as epoch milliseconds, half open. */
export type BusyMs = { start: number; end: number };

/** Guard so a corrupt or absurdly long range cannot spin the loop forever. */
const MAX_EXPANDED_DAYS = 800;

export function parseBusy(ranges: BusyIso[]): BusyMs[] {
  return ranges
    .map((range) => ({ start: Date.parse(range.start), end: Date.parse(range.end) }))
    .filter(
      (range) =>
        Number.isFinite(range.start) && Number.isFinite(range.end) && range.end > range.start,
    );
}

/** Half open overlap test: [startMs, endMs) against any busy window. */
export function overlapsBusy(startMs: number, endMs: number, ranges: BusyMs[]): boolean {
  return ranges.some((range) => range.start < endMs && range.end > startMs);
}

/** Every local calendar day touched by a busy window. */
export function blockedDayKeys(ranges: BusyMs[], tz: string = APP_TZ): Set<string> {
  const keys = new Set<string>();
  for (const range of ranges) {
    const firstDay = localDayNumber(new Date(range.start), tz);
    // end is exclusive: a window ending at local midnight does not block that day
    const lastDay = localDayNumber(new Date(range.end - 1), tz);
    let guard = 0;
    for (let day = firstDay; day <= lastDay && guard < MAX_EXPANDED_DAYS; day += 1, guard += 1) {
      keys.add(dayKeyFromNumber(day));
    }
  }
  return keys;
}

/** Start hours of the working day slots, e.g. [7 .. 16] for 07:00 to 17:00. */
export function hourSlots(
  firstHour: number = HOUR_SLOT_FIRST,
  lastEnd: number = HOUR_SLOT_LAST_END,
): number[] {
  const slots: number[] = [];
  for (let hour = firstHour; hour < lastEnd; hour += 1) slots.push(hour);
  return slots;
}

/** Which slot start hours of this local day are already taken. */
export function busyHoursForDay(
  dayKey: string,
  ranges: BusyMs[],
  firstHour: number = HOUR_SLOT_FIRST,
  lastEnd: number = HOUR_SLOT_LAST_END,
  tz: string = APP_TZ,
): Set<number> {
  const taken = new Set<number>();
  for (const hour of hourSlots(firstHour, lastEnd)) {
    const slotStart = localHourStart(dayKey, hour, tz).getTime();
    const slotEnd = localHourStart(dayKey, hour + 1, tz).getTime();
    if (overlapsBusy(slotStart, slotEnd, ranges)) taken.add(hour);
  }
  return taken;
}

export function isDayFullyBusy(
  dayKey: string,
  ranges: BusyMs[],
  firstHour: number = HOUR_SLOT_FIRST,
  lastEnd: number = HOUR_SLOT_LAST_END,
  tz: string = APP_TZ,
): boolean {
  const slots = hourSlots(firstHour, lastEnd);
  return busyHoursForDay(dayKey, ranges, firstHour, lastEnd, tz).size === slots.length;
}

// ---------------------------------------------------------------------------
// Month grid geometry, computed on integer day numbers so it can never be
// knocked sideways by the process timezone or a DST switch.
// ---------------------------------------------------------------------------

/** 0 = Monday .. 6 = Sunday. Day number 0 (1970-01-01) was a Thursday. */
export function mondayIndex(dayNumber: number): number {
  return (((dayNumber + 3) % 7) + 7) % 7;
}

export function monthKeyOf(dayKey: string): string {
  return dayKey.slice(0, 7);
}

export function addMonths(monthKey: string, delta: number): string {
  const [year, month] = monthKey.split("-").map(Number);
  const total = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonth = total - nextYear * 12 + 1;
  return `${String(nextYear).padStart(4, "0")}-${String(nextMonth).padStart(2, "0")}`;
}

export type MonthGrid = {
  monthKey: string;
  /** Six or five rows of seven day keys, Monday first. */
  weeks: string[][];
  firstDayOfMonth: number;
  daysInMonth: number;
};

export function buildMonthGrid(monthKey: string): MonthGrid {
  const [year, month] = monthKey.split("-").map(Number);
  const firstDayOfMonth = Math.round(Date.UTC(year, month - 1, 1) / 86_400_000);
  const firstOfNext = Math.round(Date.UTC(year, month, 1) / 86_400_000);
  const daysInMonth = firstOfNext - firstDayOfMonth;

  const gridStart = firstDayOfMonth - mondayIndex(firstDayOfMonth);
  const cells = Math.ceil((mondayIndex(firstDayOfMonth) + daysInMonth) / 7) * 7;

  const weeks: string[][] = [];
  for (let cell = 0; cell < cells; cell += 7) {
    const week: string[] = [];
    for (let offset = 0; offset < 7; offset += 1) {
      week.push(dayKeyFromNumber(gridStart + cell + offset));
    }
    weeks.push(week);
  }

  return { monthKey, weeks, firstDayOfMonth, daysInMonth };
}
