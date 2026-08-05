/**
 * SERVER ONLY. Reads busy windows straight out of the reservations table.
 *
 * The set of statuses here must stay in sync with the WHERE clause of the
 * "reservations_no_overlap" exclusion constraint (drizzle/0001_booking_constraints.sql).
 * The constraint is the source of truth for conflicts; this module exists for
 * UX (greying out days and hour slots) and for buffer handling, which the
 * constraint cannot express.
 */
import { and, eq, gt, inArray, isNull, lt, ne, or, sql } from "drizzle-orm";
import { db as defaultDb, type Db } from "@/db";
import { reservations } from "@/db/schema";
import { DAY_MS } from "./price";
import { inflateBusyRanges, maxBufferMinutes, type DayRule } from "./rules-core";

/** Statuses that occupy the equipment. Mirrors the exclusion constraint. */
export const BLOCKING_STATUSES = ["hold", "pending", "confirmed"] as const;

/** Statuses a customer may still cancel themselves. */
export const CANCELLABLE_STATUSES = ["pending", "confirmed"] as const;

/** Widest window the public availability endpoint will look at. */
export const MAX_WINDOW_MS = 186 * DAY_MS; // ~6 months

export type BusyRange = { startAt: Date; endAt: Date };

export type DbLike = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];

/** Raw reservation windows, no buffer applied. */
async function selectBusyRows(
  equipmentId: string,
  from: Date,
  to: Date,
  database: DbLike,
): Promise<BusyRange[]> {
  return database
    .select({ startAt: reservations.startAt, endAt: reservations.endAt })
    .from(reservations)
    .where(
      and(
        eq(reservations.equipmentId, equipmentId),
        inArray(reservations.status, [...BLOCKING_STATUSES]),
        // half open overlap test against the requested window
        lt(reservations.startAt, to),
        gt(reservations.endAt, from),
        or(
          ne(reservations.status, "hold"),
          isNull(reservations.holdExpiresAt),
          gt(reservations.holdExpiresAt, sql`now()`),
        ),
      ),
    )
    .orderBy(reservations.startAt);
}

async function selectBusyRowsForEquipment(
  equipmentIds: readonly string[],
  from: Date,
  to: Date,
  database: DbLike,
): Promise<Array<BusyRange & { equipmentId: string }>> {
  if (equipmentIds.length === 0) return [];

  return database
    .select({
      equipmentId: reservations.equipmentId,
      startAt: reservations.startAt,
      endAt: reservations.endAt,
    })
    .from(reservations)
    .where(
      and(
        inArray(reservations.equipmentId, [...equipmentIds]),
        inArray(reservations.status, [...BLOCKING_STATUSES]),
        lt(reservations.startAt, to),
        gt(reservations.endAt, from),
        or(
          ne(reservations.status, "hold"),
          isNull(reservations.holdExpiresAt),
          gt(reservations.holdExpiresAt, sql`now()`),
        ),
      ),
    )
    .orderBy(reservations.equipmentId, reservations.startAt);
}

/**
 * Active reservations for one piece of equipment overlapping [from, to),
 * inflated by the availability rule buffer on both sides.
 *
 * Expired holds are treated as free: they are cancelled lazily on the next
 * write (see createReservationTx), so reading them as busy would block
 * everyone until somebody else happened to book.
 *
 * Pass `rules` when you already loaded them to avoid a second query; when
 * omitted they are loaded here. With no rules (or bufferMinutes 0) the result
 * is exactly the stored windows.
 */
export async function getBusyRanges(
  equipmentId: string,
  from: Date,
  to: Date,
  database: DbLike = defaultDb,
  rules?: readonly DayRule[],
): Promise<BusyRange[]> {
  if (!(to.getTime() > from.getTime())) return [];

  const effectiveRules = rules ?? (await loadRules(equipmentId, database));
  const bufferMs = maxBufferMinutes(effectiveRules) * 60_000;

  if (bufferMs === 0) {
    return selectBusyRows(equipmentId, from, to, database);
  }

  // Widen the query so a reservation just outside the window whose buffer
  // reaches into it is not missed, then narrow the inflated result back down.
  const rows = await selectBusyRows(
    equipmentId,
    new Date(from.getTime() - bufferMs),
    new Date(to.getTime() + bufferMs),
    database,
  );

  return inflateBusyRanges(rows, effectiveRules)
    .filter((range) => range.startAt.getTime() < to.getTime() && range.endAt.getTime() > from.getTime())
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
}

/** Busy windows for many machines, loaded and buffer-inflated without N+1 queries. */
export async function getBusyRangesForEquipment(
  equipmentIds: readonly string[],
  from: Date,
  to: Date,
  database: DbLike = defaultDb,
  rulesByEquipment?: ReadonlyMap<string, readonly DayRule[]>,
): Promise<Map<string, BusyRange[]>> {
  const result = new Map<string, BusyRange[]>();
  for (const equipmentId of equipmentIds) result.set(equipmentId, []);
  if (equipmentIds.length === 0 || !(to.getTime() > from.getTime())) return result;

  const effectiveRules =
    rulesByEquipment ?? (await loadRulesForEquipmentIds(equipmentIds, database));
  let widestBufferMinutes = 0;
  for (const equipmentId of equipmentIds) {
    widestBufferMinutes = Math.max(
      widestBufferMinutes,
      maxBufferMinutes(effectiveRules.get(equipmentId) ?? []),
    );
  }
  const bufferMs = widestBufferMinutes * 60_000;
  const rows = await selectBusyRowsForEquipment(
    equipmentIds,
    new Date(from.getTime() - bufferMs),
    new Date(to.getTime() + bufferMs),
    database,
  );

  const rowsByEquipment = new Map<string, BusyRange[]>();
  for (const row of rows) {
    const ranges = rowsByEquipment.get(row.equipmentId) ?? [];
    ranges.push({ startAt: row.startAt, endAt: row.endAt });
    rowsByEquipment.set(row.equipmentId, ranges);
  }

  for (const equipmentId of equipmentIds) {
    const inflated = inflateBusyRanges(
      rowsByEquipment.get(equipmentId) ?? [],
      effectiveRules.get(equipmentId) ?? [],
    )
      .filter(
        (range) =>
          range.startAt.getTime() < to.getTime() && range.endAt.getTime() > from.getTime(),
      )
      .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
    result.set(equipmentId, inflated);
  }

  return result;
}

/**
 * Imported lazily to keep the module graph acyclic: rules.ts only needs the
 * DbLike type from here, which is erased at compile time.
 */
async function loadRules(equipmentId: string, database: DbLike): Promise<DayRule[]> {
  const { loadRulesForEquipment } = await import("./rules");
  return loadRulesForEquipment(equipmentId, database);
}

async function loadRulesForEquipmentIds(
  equipmentIds: readonly string[],
  database: DbLike,
): Promise<Map<string, DayRule[]>> {
  const { loadRulesForEquipmentIds: loadMany } = await import("./rules");
  return loadMany(equipmentIds, database);
}
