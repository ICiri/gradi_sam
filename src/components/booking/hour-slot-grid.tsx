"use client";

import { clsx } from "clsx";
import { hourSlots } from "@/lib/booking/blocking";
import { HOUR_SLOT_FIRST, HOUR_SLOT_LAST_END } from "@/lib/booking/price";

export type SlotState = {
  disabled: boolean;
  selected: boolean;
  busy: boolean;
};

function pad(hour: number): string {
  return String(hour).padStart(2, "0");
}

export default function HourSlotGrid({
  slotState,
  onSlotClick,
  firstHour = HOUR_SLOT_FIRST,
  lastEnd = HOUR_SLOT_LAST_END,
}: {
  slotState: (hour: number) => SlotState;
  onSlotClick: (hour: number) => void;
  firstHour?: number;
  lastEnd?: number;
}) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
      {hourSlots(firstHour, lastEnd).map((hour) => {
        const state = slotState(hour);
        return (
          <button
            key={hour}
            type="button"
            disabled={state.disabled}
            onClick={() => onSlotClick(hour)}
            aria-pressed={state.selected}
            aria-label={`${pad(hour)}:00 do ${pad(hour + 1)}:00${state.busy ? ", zauzeto" : ""}`}
            className={clsx(
              "rounded-xl border px-2 py-2 text-sm transition",
              state.selected && "border-navy-900 bg-navy-900 font-semibold text-white",
              !state.selected &&
                state.busy &&
                "cursor-not-allowed border-neutral-200 bg-neutral-100 text-neutral-400 line-through",
              !state.selected &&
                !state.busy &&
                state.disabled &&
                "cursor-not-allowed border-neutral-200 text-neutral-300",
              !state.selected &&
                !state.disabled &&
                "border-neutral-200 text-navy-900 hover:border-brand hover:bg-brand/15",
            )}
          >
            {pad(hour)}:00
          </button>
        );
      })}
    </div>
  );
}
