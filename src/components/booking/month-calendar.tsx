"use client";

import { clsx } from "clsx";
import { formatInTimeZone } from "date-fns-tz";
import { hr } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addMonths, buildMonthGrid, monthKeyOf } from "@/lib/booking/blocking";

const WEEKDAYS = ["pon", "uto", "sri", "čet", "pet", "sub", "ned"];

export type DayState = {
  /** Not clickable: in the past, busy, or outside the visible month. */
  disabled: boolean;
  /** Range endpoint (or the single selected day). */
  selected: boolean;
  /** Strictly between the two endpoints. */
  inRange: boolean;
  /** Already taken by somebody else. */
  busy: boolean;
  /** Leading or trailing filler day from a neighbouring month. */
  outside: boolean;
};

export function monthLabel(monthKey: string): string {
  const label = formatInTimeZone(new Date(`${monthKey}-01T12:00:00.000Z`), "UTC", "LLLL yyyy.", {
    locale: hr,
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export default function MonthCalendar({
  monthKey,
  onMonthKeyChange,
  minMonthKey,
  dayState,
  onDayClick,
  loading = false,
}: {
  monthKey: string;
  onMonthKeyChange: (next: string) => void;
  /** Earliest month the user may navigate back to, usually the current one. */
  minMonthKey: string;
  dayState: (dayKey: string) => DayState;
  onDayClick: (dayKey: string) => void;
  loading?: boolean;
}) {
  const grid = buildMonthGrid(monthKey);
  const canGoBack = monthKey > minMonthKey;

  return (
    <div className="select-none">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onMonthKeyChange(addMonths(monthKey, -1))}
          disabled={!canGoBack}
          aria-label="Prethodni mjesec"
          className="rounded-xl border border-neutral-200 p-2 text-neutral-600 transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </button>

        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-navy-900">{monthLabel(monthKey)}</span>
          {loading ? (
            <span className="text-xs text-muted" role="status">
              učitavanje...
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => onMonthKeyChange(addMonths(monthKey, 1))}
          aria-label="Sljedeći mjesec"
          className="rounded-xl border border-neutral-200 p-2 text-neutral-600 transition hover:bg-neutral-50"
        >
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium uppercase tracking-wide text-muted">
        {WEEKDAYS.map((weekday) => (
          <div key={weekday} className="py-1">
            {weekday}
          </div>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {grid.weeks.flat().map((dayKey) => {
          const outside = monthKeyOf(dayKey) !== monthKey;
          const state = dayState(dayKey);
          const dayNumber = Number(dayKey.slice(8, 10));

          return (
            <button
              key={dayKey}
              type="button"
              disabled={state.disabled || outside}
              onClick={() => onDayClick(dayKey)}
              aria-pressed={state.selected || state.inRange}
              aria-label={`${dayNumber}. ${monthLabel(monthKeyOf(dayKey))}${
                state.busy ? ", zauzeto" : ""
              }`}
              className={clsx(
                "relative h-10 rounded-xl text-sm transition",
                outside && "text-neutral-300",
                !outside && state.selected && "bg-navy-900 font-semibold text-white",
                !outside && !state.selected && state.inRange && "bg-brand/30 text-navy-900",
                !outside &&
                  !state.selected &&
                  !state.inRange &&
                  state.busy &&
                  "cursor-not-allowed bg-neutral-100 text-neutral-400 line-through",
                !outside &&
                  !state.selected &&
                  !state.inRange &&
                  !state.busy &&
                  state.disabled &&
                  "cursor-not-allowed text-neutral-300",
                !outside &&
                  !state.disabled &&
                  !state.selected &&
                  !state.inRange &&
                  "text-navy-900 hover:bg-brand/20",
              )}
            >
              {dayNumber}
            </button>
          );
        })}
      </div>
    </div>
  );
}
