"use client";

// CONTRACT: the booking workstream owns and implements this component.
// The catalog workstream imports it on the equipment detail page and passes
// the equipment fields below; it must not change this props shape without
// coordination.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { formatInTimeZone } from "date-fns-tz";
import { hr } from "date-fns/locale";
import { CalendarDays, CheckCircle2, Clock, Loader2, TriangleAlert } from "lucide-react";
import { createReservation } from "@/lib/booking/actions";
import {
  blockedDayKeys,
  buildMonthGrid,
  busyHoursForDay,
  isDayFullyBusy,
  monthKeyOf,
  parseBusy,
  type BusyIso,
  type BusyMs,
} from "@/lib/booking/blocking";
import {
  dayKeyFromNumber,
  dayNumberFromKey,
  formatQuantity,
  localDayKey,
  localDayStart,
  localHourStart,
  MAX_DAYS,
  tryCalcQuote,
} from "@/lib/booking/price";
import {
  checkAgainstRules,
  resolveDayWindow,
  resolveDurationLimits,
  slotBoundsForWindow,
  type DayRule,
} from "@/lib/booking/rules-core";
import { APP_TZ, formatEur, formatPrice } from "@/lib/format";
import HourSlotGrid, { type SlotState } from "./hour-slot-grid";
import MonthCalendar, { type DayState } from "./month-calendar";

export type BookingPanelEquipment = {
  id: string;
  slug: string;
  name: string;
  pricingUnit: "hour" | "day";
  priceCents: number;
  depositCents: number;
};

/** How far past the start of the visible month we prefetch busy windows. */
const FETCH_HORIZON_DAYS = 120;

function formatDay(instant: Date): string {
  return formatInTimeZone(instant, APP_TZ, "dd.MM.yyyy.", { locale: hr });
}

function formatTime(instant: Date): string {
  return formatInTimeZone(instant, APP_TZ, "HH:mm", { locale: hr });
}

export default function BookingPanel({ equipment }: { equipment: BookingPanelEquipment }) {
  const router = useRouter();
  const isDayUnit = equipment.pricingUnit === "day";

  const [clockMs, setClockMs] = useState(() => Date.now());
  const [monthKey, setMonthKey] = useState(() => monthKeyOf(localDayKey(new Date())));

  const [busy, setBusy] = useState<BusyMs[]>([]);
  const [rules, setRules] = useState<DayRule[]>([]);
  const [busyLoading, setBusyLoading] = useState(true);
  const [busyError, setBusyError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  // day pricing selection: inclusive first and last rental day
  const [startDayKey, setStartDayKey] = useState<string | null>(null);
  const [endDayKey, setEndDayKey] = useState<string | null>(null);
  // hour pricing selection: one day plus a contiguous run of slots
  const [hourDayKey, setHourDayKey] = useState<string | null>(null);
  const [startHour, setStartHour] = useState<number | null>(null);
  const [endHour, setEndHour] = useState<number | null>(null);

  const [hint, setHint] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Keep following the clock on the client so a page that sits open across
  // midnight or past an hour slot does not keep stale days and slots enabled.
  // The first tick fires right after hydration and corrects the server value.
  useEffect(() => {
    const tick = () => setClockMs(Date.now());
    const afterHydration = setTimeout(tick, 0);
    const everyMinute = setInterval(tick, 60_000);
    return () => {
      clearTimeout(afterHydration);
      clearInterval(everyMinute);
    };
  }, []);

  const nowMs = clockMs;
  const today = useMemo(() => localDayKey(new Date(clockMs)), [clockMs]);
  const currentMonthKey = monthKeyOf(today);

  /** Every trigger of the availability fetch goes through here or submit(). */
  const changeMonth = useCallback((next: string) => {
    setMonthKey(next);
    setBusyLoading(true);
    setBusyError(null);
  }, []);

  const refetchBusy = useCallback(() => {
    setReloadToken((token) => token + 1);
    setBusyLoading(true);
    setBusyError(null);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const gridStartDay = dayNumberFromKey(buildMonthGrid(monthKey).weeks[0][0]);
    const from = localDayStart(dayKeyFromNumber(gridStartDay));
    const to = localDayStart(dayKeyFromNumber(gridStartDay + FETCH_HORIZON_DAYS));

    const params = new URLSearchParams({
      equipmentId: equipment.id,
      from: from.toISOString(),
      to: to.toISOString(),
    });

    fetch(`/api/availability?${params.toString()}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`availability ${response.status}`);
        const data = (await response.json()) as { busy?: BusyIso[]; rules?: DayRule[] };
        // Busy windows already include the rule buffer, applied server side.
        setBusy(parseBusy(data.busy ?? []));
        setRules(Array.isArray(data.rules) ? data.rules : []);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setBusyError("Ne mogu učitati dostupnost. Provjeri vezu i pokušaj ponovno.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusyLoading(false);
      });

    return () => controller.abort();
  }, [equipment.id, monthKey, reloadToken]);

  const blockedDays = useMemo(() => blockedDayKeys(busy), [busy]);

  /**
   * For hourly equipment a day is unusable when the rules close it or when
   * every slot inside its working hours is taken.
   */
  const unavailableDays = useMemo(() => {
    const set = new Set<string>();
    if (isDayUnit) return set;
    for (const dayKey of buildMonthGrid(monthKey).weeks.flat()) {
      const window = resolveDayWindow(rules, dayKey);
      if (window.closed) {
        set.add(dayKey);
        continue;
      }
      const bounds = slotBoundsForWindow(window);
      if (busy.length > 0 && isDayFullyBusy(dayKey, busy, bounds.firstHour, bounds.lastEndHour)) {
        set.add(dayKey);
      }
    }
    return set;
  }, [isDayUnit, busy, monthKey, rules]);

  /** Working hours of the day the user picked, or of today as a preview. */
  const activeWindow = useMemo(
    () => resolveDayWindow(rules, hourDayKey ?? startDayKey ?? today),
    [rules, hourDayKey, startDayKey, today],
  );
  const slotBounds = useMemo(() => slotBoundsForWindow(activeWindow), [activeWindow]);
  const durationLimits = useMemo(
    () => resolveDurationLimits(activeWindow, equipment.pricingUnit),
    [activeWindow, equipment.pricingUnit],
  );

  const busyHours = useMemo(
    () =>
      hourDayKey
        ? busyHoursForDay(hourDayKey, busy, slotBounds.firstHour, slotBounds.lastEndHour)
        : new Set<number>(),
    [hourDayKey, busy, slotBounds],
  );

  const isSlotBlocked = useCallback(
    (hour: number) => {
      if (!hourDayKey) return true;
      if (busyHours.has(hour)) return true;
      return localHourStart(hourDayKey, hour).getTime() < nowMs;
    },
    [hourDayKey, busyHours, nowMs],
  );

  const resetSelection = useCallback(() => {
    setStartDayKey(null);
    setEndDayKey(null);
    setStartHour(null);
    setEndHour(null);
  }, []);

  const range = useMemo(() => {
    if (isDayUnit) {
      if (!startDayKey) return null;
      const lastDayKey = endDayKey ?? startDayKey;
      return {
        startAt: localDayStart(startDayKey),
        endAt: localDayStart(dayKeyFromNumber(dayNumberFromKey(lastDayKey) + 1)),
        lastDayKey,
      };
    }
    if (!hourDayKey || startHour === null) return null;
    return {
      startAt: localHourStart(hourDayKey, startHour),
      endAt: localHourStart(hourDayKey, endHour ?? startHour + 1),
      lastDayKey: hourDayKey,
    };
  }, [isDayUnit, startDayKey, endDayKey, hourDayKey, startHour, endHour]);

  const quoteResult = useMemo(
    () =>
      range
        ? tryCalcQuote({
            pricingUnit: equipment.pricingUnit,
            priceCents: equipment.priceCents,
            depositCents: equipment.depositCents,
            startAt: range.startAt,
            endAt: range.endAt,
          })
        : null,
    [range, equipment.pricingUnit, equipment.priceCents, equipment.depositCents],
  );
  const quote = quoteResult?.ok ? quoteResult.quote : null;

  /**
   * The same check the server runs inside the transaction, so an out of hours
   * or too short selection is refused before a pointless round trip.
   */
  const ruleViolation = useMemo(
    () =>
      range && quote
        ? checkAgainstRules({
            rules,
            pricingUnit: equipment.pricingUnit,
            startAt: range.startAt,
            endAt: range.endAt,
            quantity: quote.quantity,
          })
        : null,
    [range, quote, rules, equipment.pricingUnit],
  );

  const handleDayClick = useCallback(
    (dayKey: string) => {
      setHint(null);
      setFormError(null);

      if (!isDayUnit) {
        setHourDayKey(dayKey);
        setStartHour(null);
        setEndHour(null);
        return;
      }

      if (!startDayKey || endDayKey) {
        setStartDayKey(dayKey);
        setEndDayKey(null);
        return;
      }

      const first = dayNumberFromKey(startDayKey);
      const clicked = dayNumberFromKey(dayKey);

      if (clicked < first) {
        setStartDayKey(dayKey);
        setEndDayKey(null);
        return;
      }
      if (clicked === first) {
        setEndDayKey(dayKey);
        return;
      }
      for (let day = first + 1; day <= clicked; day += 1) {
        if (blockedDays.has(dayKeyFromNumber(day))) {
          setHint("Raspon prelazi preko zauzetog dana. Odaberi kraći raspon.");
          setStartDayKey(dayKey);
          setEndDayKey(null);
          return;
        }
      }
      const maxDays = Math.min(MAX_DAYS, durationLimits.maxQuantity ?? MAX_DAYS);
      if (clicked - first + 1 > maxDays) {
        setHint(`Najam može trajati najviše ${formatQuantity(maxDays, "day")}.`);
        return;
      }
      setEndDayKey(dayKey);
    },
    [isDayUnit, startDayKey, endDayKey, blockedDays, durationLimits.maxQuantity],
  );

  const handleSlotClick = useCallback(
    (hour: number) => {
      setHint(null);
      setFormError(null);

      if (startHour === null || endHour !== null) {
        setStartHour(hour);
        setEndHour(null);
        return;
      }
      if (hour < startHour) {
        setStartHour(hour);
        setEndHour(null);
        return;
      }
      if (hour === startHour) {
        setEndHour(hour + 1);
        return;
      }
      for (let candidate = startHour; candidate <= hour; candidate += 1) {
        if (isSlotBlocked(candidate)) {
          setHint("Raspon prelazi preko zauzetog sata. Odaberi kraći raspon.");
          setStartHour(hour);
          setEndHour(null);
          return;
        }
      }
      const maxHours = durationLimits.maxQuantity;
      if (maxHours !== null && hour + 1 - startHour > maxHours) {
        setHint(`Najam može trajati najviše ${formatQuantity(maxHours, "hour")}.`);
        return;
      }
      setEndHour(hour + 1);
    },
    [startHour, endHour, isSlotBlocked, durationLimits.maxQuantity],
  );

  const dayStateFor = useCallback(
    (dayKey: string): DayState => {
      const busyDay = isDayUnit ? blockedDays.has(dayKey) : unavailableDays.has(dayKey);
      // For hourly equipment today is also unusable once its last slot started.
      const lastSlotHour = slotBoundsForWindow(resolveDayWindow(rules, dayKey)).lastEndHour - 1;
      const past =
        dayKey < today ||
        (!isDayUnit &&
          dayKey === today &&
          localHourStart(dayKey, lastSlotHour).getTime() < nowMs);

      let selected = false;
      let inRange = false;

      if (isDayUnit && startDayKey) {
        const first = dayNumberFromKey(startDayKey);
        const last = dayNumberFromKey(endDayKey ?? startDayKey);
        const current = dayNumberFromKey(dayKey);
        selected = current === first || current === last;
        inRange = current > first && current < last;
      } else if (!isDayUnit && hourDayKey === dayKey) {
        selected = true;
      }

      return { disabled: past || busyDay, selected, inRange, busy: busyDay, outside: false };
    },
    [
      isDayUnit,
      blockedDays,
      unavailableDays,
      rules,
      today,
      nowMs,
      startDayKey,
      endDayKey,
      hourDayKey,
    ],
  );

  const slotStateFor = useCallback(
    (hour: number): SlotState => {
      const from = startHour;
      const to = endHour ?? (startHour === null ? null : startHour + 1);
      const selected = from !== null && to !== null && hour >= from && hour < to;
      return { disabled: isSlotBlocked(hour) && !selected, selected, busy: busyHours.has(hour) };
    },
    [isSlotBlocked, startHour, endHour, busyHours],
  );

  const submit = useCallback(() => {
    if (!range || !quote || ruleViolation) return;
    setFormError(null);
    setHint(null);

    startTransition(async () => {
      const result = await createReservation({
        equipmentId: equipment.id,
        slug: equipment.slug,
        startAt: range.startAt.toISOString(),
        endAt: range.endAt.toISOString(),
      });

      if (result.ok) {
        setSuccessId(result.reservationId);
        resetSelection();
        refetchBusy();
        return;
      }
      if (result.error === "auth") {
        router.push(result.redirectTo);
        return;
      }
      setFormError(result.message);
      if (result.error === "conflict") {
        resetSelection();
        refetchBusy();
      }
    });
  }, [
    range,
    quote,
    ruleViolation,
    equipment.id,
    equipment.slug,
    resetSelection,
    refetchBusy,
    router,
  ]);

  // -------------------------------------------------------------------------
  // Success state
  // -------------------------------------------------------------------------
  if (successId) {
    return (
      <div id="booking-panel" className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5">
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <CheckCircle2 className="h-12 w-12 text-emerald-600" aria-hidden />
          <p className="text-base font-semibold text-navy-900">
            Rezervacija je zaprimljena i čeka potvrdu najmodavca.
          </p>
          <p className="text-sm text-muted">
            Obavijest slijedi kad najmodavac potvrdi termin.
          </p>
          <Link
            href="/moje-rezervacije"
            className="mt-1 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-navy-900 transition hover:bg-brand-bright"
          >
            Moje rezervacije
          </Link>
          <button
            type="button"
            onClick={() => setSuccessId(null)}
            className="text-sm font-medium text-muted underline underline-offset-4 hover:text-navy-900"
          >
            Rezerviraj još jedan termin
          </button>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Booking form
  // -------------------------------------------------------------------------
  return (
    <div id="booking-panel" className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold text-navy-900">Rezerviraj termin</h2>
        <span className="text-sm font-semibold text-navy-900">
          {formatPrice(equipment.priceCents, equipment.pricingUnit)}
        </span>
      </div>

      <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
        {isDayUnit ? (
          <>
            <CalendarDays className="h-4 w-4 shrink-0" aria-hidden />
            Odaberi prvi i zadnji dan najma.
          </>
        ) : (
          <>
            <Clock className="h-4 w-4 shrink-0" aria-hidden />
            Odaberi dan, pa sate najma.
          </>
        )}
      </p>

      <div className="mt-4">
        <MonthCalendar
          monthKey={monthKey}
          onMonthKeyChange={changeMonth}
          minMonthKey={currentMonthKey}
          dayState={dayStateFor}
          onDayClick={handleDayClick}
          loading={busyLoading}
        />
      </div>

      {!isDayUnit ? (
        <div className="mt-5">
          <p className="mb-2 text-sm font-semibold text-navy-900">
            {hourDayKey ? `Sati za ${formatDay(localDayStart(hourDayKey))}` : "Sati najma"}
          </p>
          {hourDayKey ? (
            activeWindow.closed ? (
              <p className="text-sm text-muted">Tog dana oprema nije dostupna za najam.</p>
            ) : (
              <HourSlotGrid
                slotState={slotStateFor}
                onSlotClick={handleSlotClick}
                firstHour={slotBounds.firstHour}
                lastEnd={slotBounds.lastEndHour}
              />
            )
          ) : (
            <p className="text-sm text-muted">Prvo odaberi dan u kalendaru.</p>
          )}
          <p className="mt-2 text-xs text-muted">
            Radno vrijeme za preuzimanje: {activeWindow.opensAt} do {activeWindow.closesAt}.
          </p>
        </div>
      ) : null}

      {busyError ? (
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {busyError}
        </p>
      ) : null}

      {hint ? <p className="mt-4 text-sm text-amber-800">{hint}</p> : null}

      <div className="mt-5 border-t border-neutral-200 pt-4">
        {range && quote ? (
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">{isDayUnit ? "Termin najma" : "Sati najma"}</dt>
              <dd className="text-right font-medium text-navy-900">
                {isDayUnit
                  ? `${formatDay(range.startAt)} do ${formatDay(localDayStart(range.lastDayKey))}`
                  : `${formatDay(range.startAt)}, ${formatTime(range.startAt)} do ${formatTime(range.endAt)}`}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Trajanje</dt>
              <dd className="font-medium text-navy-900">
                {formatQuantity(quote.quantity, quote.pricingUnit)}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">
                Najam ({formatEur(quote.unitPriceCents)} x {quote.quantity})
              </dt>
              <dd className="font-medium text-navy-900">{formatEur(quote.subtotalCents)}</dd>
            </div>
            {quote.depositCents > 0 ? (
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Polog</dt>
                <dd className="font-medium text-navy-900">{formatEur(quote.depositCents)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-3 border-t border-neutral-200 pt-2 text-base">
              <dt className="font-bold uppercase tracking-wide text-navy-900">Ukupno</dt>
              <dd className="font-bold text-navy-900">{formatEur(quote.totalCents)}</dd>
            </div>
          </dl>
        ) : (
          <p className="text-sm text-muted">
            {quoteResult && !quoteResult.ok
              ? quoteResult.message
              : isDayUnit
                ? "Odaberi termin da vidiš cijenu."
                : "Odaberi dan i sate da vidiš cijenu."}
          </p>
        )}
      </div>

      {ruleViolation ? (
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {ruleViolation.message}
        </p>
      ) : null}

      {formError ? (
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-900">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {formError}
        </p>
      ) : null}

      <button
        type="button"
        onClick={submit}
        disabled={!range || !quote || !!ruleViolation || isPending}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-base font-bold text-navy-900 transition hover:bg-brand-bright disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-500"
      >
        {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
        Rezerviraj
      </button>

      <p className="mt-3 text-center text-xs text-muted">
        Bez naplate online. Plaćanje kod preuzimanja.
      </p>
    </div>
  );
}
