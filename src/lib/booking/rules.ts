/**
 * SERVER ONLY entry point for availability rules. Re-exports the whole pure
 * core so server code has a single import site; client code must import
 * "./rules-core" directly, which carries no database dependency.
 */
import { asc, eq } from "drizzle-orm";
import { db as defaultDb } from "@/db";
import { availabilityRules } from "@/db/schema";
import type { DbLike } from "./availability";
import type { DayRule } from "./rules-core";

export * from "./rules-core";

/**
 * All rules for one piece of equipment, ordered by id so that resolveDayWindow
 * breaks ties between equally specific rules deterministically.
 * Pass a transaction handle to read them inside createReservationTx.
 */
export async function loadRulesForEquipment(
  equipmentId: string,
  database: DbLike = defaultDb,
): Promise<DayRule[]> {
  return database
    .select({
      weekday: availabilityRules.weekday,
      opensAt: availabilityRules.opensAt,
      closesAt: availabilityRules.closesAt,
      minDurationMinutes: availabilityRules.minDurationMinutes,
      maxDurationMinutes: availabilityRules.maxDurationMinutes,
      bufferMinutes: availabilityRules.bufferMinutes,
    })
    .from(availabilityRules)
    .where(eq(availabilityRules.equipmentId, equipmentId))
    .orderBy(asc(availabilityRules.id));
}
