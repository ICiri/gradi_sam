import { formatInTimeZone } from "date-fns-tz";
import { hr } from "date-fns/locale";

import { localDayKey, localDayStart } from "@/lib/booking/price";
import { APP_TZ } from "@/lib/format";

/**
 * Europe/Zagreb date formatting for the provider screens. The day range logic
 * reuses the booking helpers so the provider and the customer see the exact
 * same interval for the same reservation.
 *
 * Plurals live in ./plural (dependency free) and are re-exported here for
 * convenience on the server side.
 */

export {
  blockingReservationsPhrase,
  centsToEuroInput,
  machineCountLabel,
  reservationCountLabel,
} from "./plural";

export function formatDay(instant: Date): string {
  return formatInTimeZone(instant, APP_TZ, "dd.MM.yyyy.", { locale: hr });
}

export function formatTime(instant: Date): string {
  return formatInTimeZone(instant, APP_TZ, "HH:mm", { locale: hr });
}

export function formatDayTime(instant: Date): string {
  return `${formatDay(instant)} u ${formatTime(instant)}`;
}

/** Whole days are inclusive; hourly rentals show the clock window. */
export function formatRangeLabel(
  startAt: Date,
  endAt: Date,
  unit: "hour" | "day",
): string {
  if (unit === "day") {
    // endAt is the exclusive end, so the last rental day is the day before it.
    const lastDay = localDayStart(localDayKey(new Date(endAt.getTime() - 1)));
    const first = formatDay(startAt);
    const last = formatDay(lastDay);
    return first === last ? first : `${first} do ${last}`;
  }
  return `${formatDay(startAt)}, ${formatTime(startAt)} do ${formatTime(endAt)}`;
}
