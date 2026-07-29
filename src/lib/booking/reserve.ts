/**
 * SERVER ONLY. The transactional core of booking.
 *
 * Conflict prevention is NOT done here. The database owns it through
 *   EXCLUDE USING gist (equipment_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&)
 *     WHERE (status IN ('hold','pending','confirmed'))
 * so two concurrent inserts for the same window can never both commit. This
 * module's job is to do the write inside one transaction, snapshot the price,
 * and translate Postgres error 23P01 into a typed BookingConflictError.
 *
 * Written as a plain function taking the db handle so tests can drive it
 * directly and fire two calls concurrently.
 */
import { and, eq, isNull, lt, sql } from "drizzle-orm";
import { auditLogs, equipment as equipmentTable, reservations } from "@/db/schema";
import type { Db } from "@/db";
import { getBusyRanges, type DbLike } from "./availability";
import { calcQuote, QuoteError } from "./price";
import {
  checkAgainstRules,
  loadRulesForEquipment,
  maxBufferMinutes,
  type RuleViolationCode,
} from "./rules";

export const EXCLUSION_VIOLATION = "23P01";

/**
 * Transient SQLSTATEs worth retrying. A burst of simultaneous bookings for the
 * same window can deadlock (40P01) between the lazy hold cancellation row locks
 * and the gist exclusion constraint's transaction wait: the exclusion check
 * waits on the other transaction's XID, which can cross with a row lock the
 * other transaction wants. The deadlock victim is not necessarily the loser, so
 * it gets another go; if the window really is taken it then fails cleanly with
 * 23P01. Verified against the real database with a five way stampede.
 */
export const RETRYABLE_CODES: readonly string[] = ["40001", "40P01"];
export const MAX_TX_ATTEMPTS = 3;

/** Shown when a requested window lands inside another rental's buffer. */
export const BUFFER_CONFLICT_MESSAGE =
  "Termin je preblizu drugoj rezervaciji. Odaberi termin s više razmaka.";

/** Shown when retries ran out because too many people want the same window. */
export const CONTENTION_MESSAGE =
  "Previše zahtjeva za isti termin. Pokušaj ponovno za nekoliko sekundi.";

export type Reservation = typeof reservations.$inferSelect;

export class BookingConflictError extends Error {
  readonly code = "conflict" as const;
  readonly pgCode = EXCLUSION_VIOLATION;

  constructor(message = "Termin je upravo zauzet. Odaberi drugi termin.", cause?: unknown) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "BookingConflictError";
  }
}

export class BookingUnavailableError extends Error {
  readonly code = "unavailable" as const;

  constructor(message = "Oprema trenutno nije dostupna za najam.") {
    super(message);
    this.name = "BookingUnavailableError";
  }
}

/** An availability_rules violation: working hours, min or max duration. */
export class BookingRuleError extends Error {
  readonly code = "rules" as const;
  readonly violation: RuleViolationCode;

  constructor(violation: RuleViolationCode, message: string) {
    super(message);
    this.name = "BookingRuleError";
    this.violation = violation;
  }
}

/** Walk an error and its .cause chain; drizzle can wrap driver errors. */
function causeChain(error: unknown): unknown[] {
  const chain: unknown[] = [];
  let current: unknown = error;
  for (let depth = 0; current !== null && current !== undefined && depth < 6; depth += 1) {
    chain.push(current);
    current = (current as { cause?: unknown }).cause;
  }
  return chain;
}

/**
 * postgres.js surfaces PostgresError with a .code string. drizzle may wrap it
 * in a DrizzleQueryError, so check the whole cause chain.
 */
export function isExclusionViolation(error: unknown): boolean {
  return hasSqlState(error, [EXCLUSION_VIOLATION]);
}

/** Deadlock or serialization failure: the transaction rolled back, try again. */
export function isRetryableTxError(error: unknown): boolean {
  return hasSqlState(error, RETRYABLE_CODES);
}

function hasSqlState(error: unknown, codes: readonly string[]): boolean {
  return causeChain(error).some((link) => {
    if (typeof link !== "object" || link === null) return false;
    const code = (link as { code?: unknown }).code;
    return typeof code === "string" && codes.includes(code);
  });
}

/**
 * Our own typed errors thrown inside the transaction callback should reach the
 * caller unwrapped even if something in between decides to wrap them.
 */
function knownCause(error: unknown): Error | undefined {
  return causeChain(error).find(
    (link) =>
      link instanceof BookingConflictError ||
      link instanceof BookingUnavailableError ||
      link instanceof BookingRuleError ||
      link instanceof QuoteError,
  ) as Error | undefined;
}

export type CreateReservationTxInput = {
  equipmentId: string;
  customerId: string;
  startAt: Date;
  endAt: Date;
  note?: string | null;
};

/**
 * Cancel holds for this equipment whose hold_expires_at has passed. Called at
 * the top of every reservation write so abandoned holds free themselves up
 * without a cron job.
 */
export async function cancelExpiredHolds(
  tx: DbLike,
  equipmentId: string,
): Promise<void> {
  await tx
    .update(reservations)
    .set({ status: "cancelled", cancelledAt: sql`now()`, updatedAt: sql`now()` })
    .where(
      and(
        eq(reservations.equipmentId, equipmentId),
        eq(reservations.status, "hold"),
        lt(reservations.holdExpiresAt, sql`now()`),
      ),
    );
}

/**
 * Create a 'pending' reservation in one transaction:
 *   a) lazily cancel expired holds for this equipment
 *   b) load the equipment (must be active and not soft deleted)
 *   c) price it server side from the CURRENT equipment price (snapshot pattern)
 *   d) enforce availability_rules: working hours, min and max duration, buffer
 *   e) insert the reservation
 *   f) write the audit log row
 *
 * Throws BookingConflictError on 23P01 (and on exhausted deadlock retries),
 * BookingUnavailableError when the equipment cannot be rented, BookingRuleError
 * on an availability rule violation, QuoteError when the window is not valid.
 *
 * A deadlock or serialization failure retries the whole transaction up to
 * MAX_TX_ATTEMPTS times; see RETRYABLE_CODES for why.
 */
export async function createReservationTx(
  database: Db,
  input: CreateReservationTxInput,
  attempt = 1,
): Promise<Reservation> {
  try {
    return await database.transaction(async (tx) => {
      // (a) abandoned holds must not block a real booking
      await cancelExpiredHolds(tx, input.equipmentId);

      // (b) equipment must exist, be active and not soft deleted
      const [item] = await tx
        .select({
          id: equipmentTable.id,
          pricingUnit: equipmentTable.pricingUnit,
          priceCents: equipmentTable.priceCents,
          depositCents: equipmentTable.depositCents,
        })
        .from(equipmentTable)
        .where(
          and(
            eq(equipmentTable.id, input.equipmentId),
            eq(equipmentTable.isActive, true),
            isNull(equipmentTable.deletedAt),
          ),
        )
        .limit(1);

      if (!item) throw new BookingUnavailableError();

      // (c) never trust a price coming from the browser
      const quote = calcQuote({
        pricingUnit: item.pricingUnit,
        priceCents: item.priceCents,
        depositCents: item.depositCents,
        startAt: input.startAt,
        endAt: input.endAt,
      });

      // (d) availability rules. The client already greys these out, but a
      // bypassed client must not get past the server.
      const rules = await loadRulesForEquipment(item.id, tx);
      const violation = checkAgainstRules({
        rules,
        pricingUnit: item.pricingUnit,
        startAt: input.startAt,
        endAt: input.endAt,
        quantity: quote.quantity,
      });
      if (violation) throw new BookingRuleError(violation.code, violation.message);

      // Buffers are the one thing the exclusion constraint cannot express, so
      // they get a best effort pre-check. Only run it when a buffer is actually
      // configured: with buffer 0 the constraint alone is both necessary and
      // sufficient, and skipping the query keeps 23P01 as the conflict path.
      if (maxBufferMinutes(rules) > 0) {
        const tooClose = await getBusyRanges(item.id, input.startAt, input.endAt, tx, rules);
        if (tooClose.length > 0) {
          throw new BookingConflictError(BUFFER_CONFLICT_MESSAGE);
        }
      }

      // (e) the exclusion constraint decides whether this row may exist
      const [created] = await tx
        .insert(reservations)
        .values({
          equipmentId: item.id,
          customerId: input.customerId,
          startAt: input.startAt,
          endAt: input.endAt,
          status: "pending",
          pricingUnitSnapshot: quote.pricingUnit,
          unitPriceCentsSnapshot: quote.unitPriceCents,
          quantity: quote.quantity,
          subtotalCents: quote.subtotalCents,
          depositCentsSnapshot: quote.depositCents,
          totalCents: quote.totalCents,
          holdExpiresAt: null,
          note: input.note ?? null,
        })
        .returning();

      // (f) audit trail
      await tx.insert(auditLogs).values({
        actorUserId: input.customerId,
        eventType: "reservation.created",
        entityType: "reservation",
        entityId: created.id,
        meta: {
          equipmentId: item.id,
          startAt: input.startAt.toISOString(),
          endAt: input.endAt.toISOString(),
          pricingUnit: quote.pricingUnit,
          quantity: quote.quantity,
          unitPriceCents: quote.unitPriceCents,
          totalCents: quote.totalCents,
        },
      });

      return created;
    });
  } catch (error) {
    if (isExclusionViolation(error)) {
      throw new BookingConflictError(undefined, error);
    }
    if (isRetryableTxError(error)) {
      if (attempt < MAX_TX_ATTEMPTS) {
        // The transaction rolled back cleanly, nothing to undo. Back off a
        // little so the winner can commit before we look again.
        await sleep(attempt * 20);
        return createReservationTx(database, input, attempt + 1);
      }
      throw new BookingConflictError(CONTENTION_MESSAGE, error);
    }
    throw knownCause(error) ?? error;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export { QuoteError };
