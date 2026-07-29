import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq, gt, inArray, like, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  auditLogs,
  availabilityRules,
  equipment as equipmentTable,
  reservations,
} from "@/db/schema";
import { getBusyRanges } from "./availability";
import {
  DAY_MS,
  dayKeyFromNumber,
  dayNumberFromKey,
  localDayStart,
  localHourStart,
  QuoteError,
} from "./price";
import { loadRulesForEquipment, type DayRule } from "./rules";
import {
  BookingConflictError,
  BookingRuleError,
  BookingUnavailableError,
  BUFFER_CONFLICT_MESSAGE,
  CONTENTION_MESSAGE,
  createReservationTx,
  EXCLUSION_VIOLATION,
  isRetryableTxError,
  MAX_TX_ATTEMPTS,
  RETRYABLE_CODES,
} from "./reserve";

const EQ_DAY = "eq-mini-bager"; // day pricing, 45.00 EUR/day, 200.00 EUR deposit
const EQ_HOUR = "eq-vilicar-diesel"; // hour pricing, 18.00 EUR/h, 100.00 EUR deposit
const CUSTOMER = "user-demo-customer";

/**
 * Every row this suite writes carries this prefix in `note`, so leftovers from
 * a crashed run get purged on the next run and nothing else in the database is
 * ever touched.
 */
const NOTE_PREFIX = "booking-test";
const RUN_ID = `${NOTE_PREFIX}:${Date.now().toString(36)}`;
const TEMP_EQUIPMENT_ID = "eq-booking-test-inactive";

// Far future playground, offset per run so parallel or leftover rows cannot
// collide with the windows we are about to claim.
const BASE_DAY = dayNumberFromKey("2027-02-01") + (Date.now() % 180);
let slotCursor = 0;

type Window = { startAt: Date; endAt: Date; startDay: number; dayKey: string };

/** Claim a fresh 10 day wide slot and return a day aligned window inside it. */
function dayWindow(lengthDays = 1, offsetDays = 0): Window {
  const startDay = BASE_DAY + slotCursor * 10 + offsetDays;
  const dayKey = dayKeyFromNumber(startDay);
  return {
    startAt: localDayStart(dayKey),
    endAt: localDayStart(dayKeyFromNumber(startDay + lengthDays)),
    startDay,
    dayKey,
  };
}

function claimSlot(): void {
  slotCursor += 1;
}

/**
 * drizzle wraps driver errors: BookingConflictError -> DrizzleQueryError ->
 * PostgresError. Dig out the real Postgres error so the test can assert on
 * SQLSTATE 23P01 and on the constraint that produced it.
 */
function driverError(error: unknown): { code?: string; constraint_name?: string } | undefined {
  let current: unknown = error;
  for (let depth = 0; current && depth < 6; depth += 1) {
    const link = current as { code?: string; constraint_name?: string; cause?: unknown };
    if (link.code === EXCLUSION_VIOLATION) return link;
    current = link.cause;
  }
  return undefined;
}

const RULE_ID_PREFIX = "rule-booking-test-";

// Availability rules are equipment wide, and vitest runs test files in parallel
// forks, so the rule tests get machines that no other booking test file books.
const RULES_EQ_DAY = "eq-bobcat-s70"; // day pricing
const RULES_EQ_HOUR = "eq-vilicar-elektro"; // hour pricing

async function purgeTestRows(): Promise<void> {
  const stale = await db
    .select({ id: reservations.id })
    .from(reservations)
    .where(like(reservations.note, `${NOTE_PREFIX}:%`));
  const ids = stale.map((row) => row.id);
  if (ids.length > 0) {
    await db.delete(auditLogs).where(inArray(auditLogs.entityId, ids));
    await db.delete(reservations).where(inArray(reservations.id, ids));
  }
  await db.delete(availabilityRules).where(like(availabilityRules.id, `${RULE_ID_PREFIX}%`));
  await db.delete(equipmentTable).where(eq(equipmentTable.id, TEMP_EQUIPMENT_ID));
}

/**
 * Attach availability rules to real seeded equipment for the duration of one
 * test, then always remove them. Rule rows are invisible in the catalog UI, so
 * this is the least intrusive way to exercise the rule path against the real db.
 */
async function withRules<T>(
  equipmentId: string,
  rules: Array<Partial<DayRule>>,
  run: (rules: DayRule[]) => Promise<T>,
): Promise<T> {
  const rows = rules.map((rule, index) => ({
    id: `${RULE_ID_PREFIX}${index}`,
    equipmentId,
    weekday: rule.weekday ?? null,
    opensAt: rule.opensAt ?? null,
    closesAt: rule.closesAt ?? null,
    minDurationMinutes: rule.minDurationMinutes ?? null,
    maxDurationMinutes: rule.maxDurationMinutes ?? null,
    bufferMinutes: rule.bufferMinutes ?? 0,
  }));

  await db.delete(availabilityRules).where(like(availabilityRules.id, `${RULE_ID_PREFIX}%`));
  await db.insert(availabilityRules).values(rows);
  try {
    return await run(await loadRulesForEquipment(equipmentId));
  } finally {
    await db.delete(availabilityRules).where(like(availabilityRules.id, `${RULE_ID_PREFIX}%`));
  }
}

beforeAll(async () => {
  await purgeTestRows();
});

afterAll(async () => {
  await purgeTestRows();
  const client = (db as unknown as { $client?: { end?: () => Promise<void> } }).$client;
  if (client?.end) await client.end();
});

describe("createReservationTx: the exclusion constraint is the referee", () => {
  it("lets exactly one of two concurrent overlapping reservations through", async () => {
    const first = dayWindow(3);
    const second = dayWindow(3, 1); // starts one day later: overlaps by 2 days
    claimSlot();

    const results = await Promise.allSettled([
      createReservationTx(db, {
        equipmentId: EQ_DAY,
        customerId: CUSTOMER,
        startAt: first.startAt,
        endAt: first.endAt,
        note: `${RUN_ID}:race-a`,
      }),
      createReservationTx(db, {
        equipmentId: EQ_DAY,
        customerId: CUSTOMER,
        startAt: second.startAt,
        endAt: second.endAt,
        note: `${RUN_ID}:race-b`,
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const reason = (rejected[0] as PromiseRejectedResult).reason;
    expect(reason).toBeInstanceOf(BookingConflictError);
    expect((reason as BookingConflictError).pgCode).toBe(EXCLUSION_VIOLATION);
    expect((reason as BookingConflictError).code).toBe("conflict");
    expect((reason as Error).message).toBe("Termin je upravo zauzet. Odaberi drugi termin.");
    // the driver level failure must really have been 23P01 on our constraint
    const pgError = driverError(reason);
    expect(pgError?.code).toBe(EXCLUSION_VIOLATION);
    expect(pgError?.constraint_name).toBe("reservations_no_overlap");

    // and the database holds exactly one row across the contested window
    const rows = await db
      .select({ id: reservations.id })
      .from(reservations)
      .where(
        and(
          eq(reservations.equipmentId, EQ_DAY),
          inArray(reservations.status, ["hold", "pending", "confirmed"]),
          lt(reservations.startAt, second.endAt),
          gt(reservations.endAt, first.startAt),
        ),
      );
    expect(rows).toHaveLength(1);
    // Postgres deadlock_timeout defaults to 1s, so a retried race is slow.
  }, 30_000);

  it("survives a wider concurrent stampede on one window with a single winner", async () => {
    const window = dayWindow(2);
    claimSlot();

    const attempts = Array.from({ length: 5 }, (_, index) =>
      createReservationTx(db, {
        equipmentId: EQ_DAY,
        customerId: CUSTOMER,
        startAt: window.startAt,
        endAt: window.endAt,
        note: `${RUN_ID}:stampede-${index}`,
      }),
    );

    const results = await Promise.allSettled(attempts);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(4);
    // Every loser must be a typed conflict, never a raw driver error. Under
    // this much contention Postgres sometimes picks a deadlock victim (40P01)
    // instead of reporting 23P01, which createReservationTx retries.
    for (const failure of rejected) {
      const reason = (failure as PromiseRejectedResult).reason;
      expect(reason).toBeInstanceOf(BookingConflictError);
      expect([
        "Termin je upravo zauzet. Odaberi drugi termin.",
        CONTENTION_MESSAGE,
      ]).toContain((reason as Error).message);
    }
    // Deliberately pathological contention: each deadlock costs at least one
    // deadlock_timeout (1s by default) before Postgres even notices it, and
    // createReservationTx then retries.
  }, 30_000);

  it("classifies deadlock and serialization failures as retryable, 23P01 as final", async () => {
    expect(RETRYABLE_CODES).toEqual(["40001", "40P01"]);
    expect(MAX_TX_ATTEMPTS).toBeGreaterThan(1);

    // shaped like what postgres.js hands back through drizzle
    const deadlock = new Error("wrapped", {
      cause: Object.assign(new Error("deadlock detected"), { code: "40P01" }),
    });
    expect(isRetryableTxError(deadlock)).toBe(true);

    const serialization = Object.assign(new Error("serialization"), { code: "40001" });
    expect(isRetryableTxError(serialization)).toBe(true);

    const exclusion = Object.assign(new Error("exclusion"), { code: EXCLUSION_VIOLATION });
    expect(isRetryableTxError(exclusion)).toBe(false);

    expect(isRetryableTxError(new Error("plain"))).toBe(false);
    expect(isRetryableTxError(null)).toBe(false);
  });

  it("allows back to back windows because the interval is half open", async () => {
    const firstDay = dayWindow(2).startDay;
    claimSlot();

    const a = await createReservationTx(db, {
      equipmentId: EQ_DAY,
      customerId: CUSTOMER,
      startAt: localDayStart(dayKeyFromNumber(firstDay)),
      endAt: localDayStart(dayKeyFromNumber(firstDay + 2)),
      note: `${RUN_ID}:adjacent-a`,
    });
    const b = await createReservationTx(db, {
      equipmentId: EQ_DAY,
      customerId: CUSTOMER,
      // starts exactly when the previous one ends
      startAt: localDayStart(dayKeyFromNumber(firstDay + 2)),
      endAt: localDayStart(dayKeyFromNumber(firstDay + 4)),
      note: `${RUN_ID}:adjacent-b`,
    });

    expect(a.id).not.toBe(b.id);
    expect(a.status).toBe("pending");
    expect(b.status).toBe("pending");
  });

  it("rejects a sequential overlapping reservation with BookingConflictError", async () => {
    const window = dayWindow(3);
    claimSlot();

    await createReservationTx(db, {
      equipmentId: EQ_DAY,
      customerId: CUSTOMER,
      startAt: window.startAt,
      endAt: window.endAt,
      note: `${RUN_ID}:seq-a`,
    });

    await expect(
      createReservationTx(db, {
        equipmentId: EQ_DAY,
        customerId: CUSTOMER,
        startAt: localDayStart(dayKeyFromNumber(window.startDay + 2)),
        endAt: localDayStart(dayKeyFromNumber(window.startDay + 4)),
        note: `${RUN_ID}:seq-b`,
      }),
    ).rejects.toBeInstanceOf(BookingConflictError);
  });

  it("does not care about a cancelled reservation on the same window", async () => {
    const window = dayWindow(2);
    claimSlot();

    const created = await createReservationTx(db, {
      equipmentId: EQ_DAY,
      customerId: CUSTOMER,
      startAt: window.startAt,
      endAt: window.endAt,
      note: `${RUN_ID}:cancelled-a`,
    });

    await db
      .update(reservations)
      .set({ status: "cancelled", cancelledAt: sql`now()` })
      .where(eq(reservations.id, created.id));

    const again = await createReservationTx(db, {
      equipmentId: EQ_DAY,
      customerId: CUSTOMER,
      startAt: window.startAt,
      endAt: window.endAt,
      note: `${RUN_ID}:cancelled-b`,
    });
    expect(again.id).not.toBe(created.id);
  });
});

describe("createReservationTx: holds", () => {
  it("lazily cancels an expired hold so it does not block a real booking", async () => {
    const window = dayWindow(2);
    claimSlot();

    const [staleHold] = await db
      .insert(reservations)
      .values({
        equipmentId: EQ_DAY,
        customerId: CUSTOMER,
        startAt: window.startAt,
        endAt: window.endAt,
        status: "hold",
        pricingUnitSnapshot: "day",
        unitPriceCentsSnapshot: 4500,
        quantity: 2,
        subtotalCents: 9000,
        depositCentsSnapshot: 20000,
        totalCents: 29000,
        holdExpiresAt: new Date(Date.now() - 60_000),
        note: `${RUN_ID}:expired-hold`,
      })
      .returning();

    // an expired hold must not be reported as busy
    const busyBefore = await getBusyRanges(
      EQ_DAY,
      new Date(window.startAt.getTime() - DAY_MS),
      new Date(window.endAt.getTime() + DAY_MS),
    );
    expect(busyBefore).toHaveLength(0);

    const created = await createReservationTx(db, {
      equipmentId: EQ_DAY,
      customerId: CUSTOMER,
      startAt: window.startAt,
      endAt: window.endAt,
      note: `${RUN_ID}:after-expired-hold`,
    });
    expect(created.status).toBe("pending");

    const [holdAfter] = await db
      .select({ status: reservations.status, cancelledAt: reservations.cancelledAt })
      .from(reservations)
      .where(eq(reservations.id, staleHold.id));
    expect(holdAfter.status).toBe("cancelled");
    expect(holdAfter.cancelledAt).toBeInstanceOf(Date);
  });

  it("still blocks on a hold that has not expired yet", async () => {
    const window = dayWindow(2);
    claimSlot();

    await db.insert(reservations).values({
      equipmentId: EQ_DAY,
      customerId: CUSTOMER,
      startAt: window.startAt,
      endAt: window.endAt,
      status: "hold",
      pricingUnitSnapshot: "day",
      unitPriceCentsSnapshot: 4500,
      quantity: 2,
      subtotalCents: 9000,
      depositCentsSnapshot: 20000,
      totalCents: 29000,
      holdExpiresAt: new Date(Date.now() + 3_600_000),
      note: `${RUN_ID}:live-hold`,
    });

    await expect(
      createReservationTx(db, {
        equipmentId: EQ_DAY,
        customerId: CUSTOMER,
        startAt: window.startAt,
        endAt: window.endAt,
        note: `${RUN_ID}:blocked-by-live-hold`,
      }),
    ).rejects.toBeInstanceOf(BookingConflictError);
  });
});

describe("createReservationTx: snapshots and audit trail", () => {
  it("snapshots the current equipment price and writes an audit log row", async () => {
    const window = dayWindow(3);
    claimSlot();

    const created = await createReservationTx(db, {
      equipmentId: EQ_DAY,
      customerId: CUSTOMER,
      startAt: window.startAt,
      endAt: window.endAt,
      note: `${RUN_ID}:snapshot`,
    });

    const [item] = await db
      .select({
        priceCents: equipmentTable.priceCents,
        depositCents: equipmentTable.depositCents,
      })
      .from(equipmentTable)
      .where(eq(equipmentTable.id, EQ_DAY));

    expect(created.status).toBe("pending");
    expect(created.pricingUnitSnapshot).toBe("day");
    expect(created.unitPriceCentsSnapshot).toBe(item.priceCents);
    expect(created.depositCentsSnapshot).toBe(item.depositCents);
    expect(created.quantity).toBe(3);
    expect(created.subtotalCents).toBe(3 * item.priceCents);
    expect(created.totalCents).toBe(3 * item.priceCents + item.depositCents);
    expect(created.holdExpiresAt).toBeNull();
    expect(created.startAt.getTime()).toBe(window.startAt.getTime());
    expect(created.endAt.getTime()).toBe(window.endAt.getTime());

    const logs = await db
      .select({ eventType: auditLogs.eventType, actorUserId: auditLogs.actorUserId })
      .from(auditLogs)
      .where(and(eq(auditLogs.entityId, created.id), eq(auditLogs.entityType, "reservation")));
    expect(logs).toHaveLength(1);
    expect(logs[0].eventType).toBe("reservation.created");
    expect(logs[0].actorUserId).toBe(CUSTOMER);
  });

  it("prices hourly equipment by the hour", async () => {
    const window = dayWindow(1);
    claimSlot();

    const created = await createReservationTx(db, {
      equipmentId: EQ_HOUR,
      customerId: CUSTOMER,
      startAt: localHourStart(window.dayKey, 8),
      endAt: localHourStart(window.dayKey, 12),
      note: `${RUN_ID}:hourly`,
    });

    expect(created.pricingUnitSnapshot).toBe("hour");
    expect(created.quantity).toBe(4);
    expect(created.unitPriceCentsSnapshot).toBe(1800);
    expect(created.subtotalCents).toBe(7200);
    expect(created.totalCents).toBe(7200 + 1800 * 0 + 10000);
  });
});

describe("createReservationTx: refusals", () => {
  it("refuses unknown equipment", async () => {
    const window = dayWindow(1);
    claimSlot();

    await expect(
      createReservationTx(db, {
        equipmentId: "eq-does-not-exist",
        customerId: CUSTOMER,
        startAt: window.startAt,
        endAt: window.endAt,
        note: `${RUN_ID}:unknown-equipment`,
      }),
    ).rejects.toBeInstanceOf(BookingUnavailableError);
  });

  it("refuses inactive or soft deleted equipment", async () => {
    const window = dayWindow(1);
    claimSlot();

    await db.insert(equipmentTable).values({
      id: TEMP_EQUIPMENT_ID,
      providerId: "prov-cirijevi",
      categoryId: "cat-excavators",
      name: "Test stroj (neaktivan)",
      slug: "booking-test-neaktivan",
      pricingUnit: "day",
      priceCents: 1000,
      depositCents: 0,
      isActive: false,
      deletedAt: new Date(),
    });

    try {
      await expect(
        createReservationTx(db, {
          equipmentId: TEMP_EQUIPMENT_ID,
          customerId: CUSTOMER,
          startAt: window.startAt,
          endAt: window.endAt,
          note: `${RUN_ID}:inactive-equipment`,
        }),
      ).rejects.toBeInstanceOf(BookingUnavailableError);
    } finally {
      await db.delete(equipmentTable).where(eq(equipmentTable.id, TEMP_EQUIPMENT_ID));
    }
  });

  it("refuses a window that is not aligned to local midnight for day pricing", async () => {
    const window = dayWindow(1);
    claimSlot();

    await expect(
      createReservationTx(db, {
        equipmentId: EQ_DAY,
        customerId: CUSTOMER,
        startAt: localHourStart(window.dayKey, 9),
        endAt: localHourStart(window.dayKey, 17),
        note: `${RUN_ID}:misaligned`,
      }),
    ).rejects.toBeInstanceOf(QuoteError);

    // nothing may have been written
    const rows = await db
      .select({ id: reservations.id })
      .from(reservations)
      .where(
        and(
          eq(reservations.equipmentId, EQ_DAY),
          lt(reservations.startAt, window.endAt),
          gt(reservations.endAt, window.startAt),
        ),
      );
    expect(rows).toHaveLength(0);
  });
});

describe("createReservationTx: availability rules", () => {
  it("loads rules for the equipment in id order", async () => {
    await withRules(
      RULES_EQ_HOUR,
      [
        { opensAt: "08:00", closesAt: "16:00" },
        { weekday: 6, opensAt: "09:00", closesAt: "13:00" },
      ],
      async (rules) => {
        expect(rules).toHaveLength(2);
        expect(rules[0].opensAt).toBe("08:00");
        expect(rules[0].weekday).toBeNull();
        expect(rules[1].weekday).toBe(6);
        expect(rules[1].bufferMinutes).toBe(0);
      },
    );
  });

  it("refuses an hourly booking outside the working hours even if the client is bypassed", async () => {
    const window = dayWindow(1);
    claimSlot();

    await withRules(RULES_EQ_HOUR, [{ opensAt: "08:00", closesAt: "16:00" }], async () => {
      // 07:00 to 08:00 would be a perfectly good slot under the default hours
      const attempt = createReservationTx(db, {
        equipmentId: RULES_EQ_HOUR,
        customerId: CUSTOMER,
        startAt: localHourStart(window.dayKey, 7),
        endAt: localHourStart(window.dayKey, 8),
        note: `${RUN_ID}:before-opening`,
      });

      await expect(attempt).rejects.toBeInstanceOf(BookingRuleError);
      await attempt.catch((error: BookingRuleError) => {
        expect(error.violation).toBe("outside_window");
        expect(error.message).toBe("Najam je moguć od 08:00 do 16:00.");
      });

      // and nothing was written
      const rows = await db
        .select({ id: reservations.id })
        .from(reservations)
        .where(
          and(
            eq(reservations.equipmentId, RULES_EQ_HOUR),
            lt(reservations.startAt, localHourStart(window.dayKey, 8)),
            gt(reservations.endAt, localHourStart(window.dayKey, 7)),
          ),
        );
      expect(rows).toHaveLength(0);

      // inside the window it goes through
      const inside = await createReservationTx(db, {
        equipmentId: RULES_EQ_HOUR,
        customerId: CUSTOMER,
        startAt: localHourStart(window.dayKey, 8),
        endAt: localHourStart(window.dayKey, 10),
        note: `${RUN_ID}:inside-window`,
      });
      expect(inside.quantity).toBe(2);
    });
  });

  it("refuses an hourly booking that runs past closing time", async () => {
    const window = dayWindow(1);
    claimSlot();

    await withRules(RULES_EQ_HOUR, [{ opensAt: "08:00", closesAt: "16:00" }], async () => {
      await expect(
        createReservationTx(db, {
          equipmentId: RULES_EQ_HOUR,
          customerId: CUSTOMER,
          startAt: localHourStart(window.dayKey, 15),
          endAt: localHourStart(window.dayKey, 17),
          note: `${RUN_ID}:past-closing`,
        }),
      ).rejects.toBeInstanceOf(BookingRuleError);
    });
  });

  it("enforces the minimum duration on hourly equipment", async () => {
    const window = dayWindow(1);
    claimSlot();

    await withRules(RULES_EQ_HOUR, [{ minDurationMinutes: 120 }], async () => {
      const attempt = createReservationTx(db, {
        equipmentId: RULES_EQ_HOUR,
        customerId: CUSTOMER,
        startAt: localHourStart(window.dayKey, 9),
        endAt: localHourStart(window.dayKey, 10),
        note: `${RUN_ID}:too-short`,
      });
      await expect(attempt).rejects.toBeInstanceOf(BookingRuleError);
      await attempt.catch((error: BookingRuleError) => {
        expect(error.violation).toBe("min_duration");
        expect(error.message).toBe("Najkraći najam je 2 sata.");
      });

      const ok = await createReservationTx(db, {
        equipmentId: RULES_EQ_HOUR,
        customerId: CUSTOMER,
        startAt: localHourStart(window.dayKey, 9),
        endAt: localHourStart(window.dayKey, 11),
        note: `${RUN_ID}:min-ok`,
      });
      expect(ok.quantity).toBe(2);
    });
  });

  it("enforces the maximum duration on day priced equipment in whole days", async () => {
    const window = dayWindow(1);
    claimSlot();

    await withRules(RULES_EQ_DAY, [{ maxDurationMinutes: 2880 }], async () => {
      const attempt = createReservationTx(db, {
        equipmentId: RULES_EQ_DAY,
        customerId: CUSTOMER,
        startAt: localDayStart(dayKeyFromNumber(window.startDay)),
        endAt: localDayStart(dayKeyFromNumber(window.startDay + 3)),
        note: `${RUN_ID}:too-many-days`,
      });
      await expect(attempt).rejects.toBeInstanceOf(BookingRuleError);
      await attempt.catch((error: BookingRuleError) => {
        expect(error.violation).toBe("max_duration");
        expect(error.message).toBe("Najdulji najam je 2 dana.");
      });

      const ok = await createReservationTx(db, {
        equipmentId: RULES_EQ_DAY,
        customerId: CUSTOMER,
        startAt: localDayStart(dayKeyFromNumber(window.startDay)),
        endAt: localDayStart(dayKeyFromNumber(window.startDay + 2)),
        note: `${RUN_ID}:max-ok`,
      });
      expect(ok.quantity).toBe(2);
    });
  });

  it("keeps the buffer clear on both sides of an existing reservation", async () => {
    const window = dayWindow(1);
    claimSlot();

    await withRules(RULES_EQ_HOUR, [{ bufferMinutes: 60 }], async (rules) => {
      await createReservationTx(db, {
        equipmentId: RULES_EQ_HOUR,
        customerId: CUSTOMER,
        startAt: localHourStart(window.dayKey, 8),
        endAt: localHourStart(window.dayKey, 10),
        note: `${RUN_ID}:buffer-anchor`,
      });

      const dayStart = localDayStart(window.dayKey);
      const nextDay = localDayStart(dayKeyFromNumber(window.startDay + 1));

      // getBusyRanges reports the window grown by an hour on each side
      const buffered = await getBusyRanges(RULES_EQ_HOUR, dayStart, nextDay, db, rules);
      expect(buffered).toHaveLength(1);
      expect(buffered[0].startAt.toISOString()).toBe(
        localHourStart(window.dayKey, 7).toISOString(),
      );
      expect(buffered[0].endAt.toISOString()).toBe(localHourStart(window.dayKey, 11).toISOString());

      // it loads the rules itself when they are not passed in
      const selfLoaded = await getBusyRanges(RULES_EQ_HOUR, dayStart, nextDay, db);
      expect(selfLoaded[0].startAt.toISOString()).toBe(buffered[0].startAt.toISOString());

      // with no rules the stored window comes back untouched
      const raw = await getBusyRanges(RULES_EQ_HOUR, dayStart, nextDay, db, []);
      expect(raw[0].startAt.toISOString()).toBe(localHourStart(window.dayKey, 8).toISOString());
      expect(raw[0].endAt.toISOString()).toBe(localHourStart(window.dayKey, 10).toISOString());

      // booking inside the dead time is refused with its own message
      const tooClose = createReservationTx(db, {
        equipmentId: RULES_EQ_HOUR,
        customerId: CUSTOMER,
        startAt: localHourStart(window.dayKey, 10),
        endAt: localHourStart(window.dayKey, 11),
        note: `${RUN_ID}:inside-buffer`,
      });
      await expect(tooClose).rejects.toBeInstanceOf(BookingConflictError);
      await tooClose.catch((error: Error) => {
        expect(error.message).toBe(BUFFER_CONFLICT_MESSAGE);
      });

      // right after the dead time it is allowed again
      const afterBuffer = await createReservationTx(db, {
        equipmentId: RULES_EQ_HOUR,
        customerId: CUSTOMER,
        startAt: localHourStart(window.dayKey, 11),
        endAt: localHourStart(window.dayKey, 12),
        note: `${RUN_ID}:after-buffer`,
      });
      expect(afterBuffer.quantity).toBe(1);
    });
  });

  it("ignores opening hours for day priced equipment but still applies its buffer", async () => {
    const window = dayWindow(1);
    claimSlot();

    await withRules(RULES_EQ_DAY, [{ opensAt: "08:00", closesAt: "16:00", bufferMinutes: 60 }], async () => {
      // a whole day window starts at 00:00, far outside 08:00 to 16:00
      const created = await createReservationTx(db, {
        equipmentId: RULES_EQ_DAY,
        customerId: CUSTOMER,
        startAt: localDayStart(dayKeyFromNumber(window.startDay)),
        endAt: localDayStart(dayKeyFromNumber(window.startDay + 1)),
        note: `${RUN_ID}:day-ignores-hours`,
      });
      expect(created.quantity).toBe(1);

      // the buffer spills into the neighbouring days, so back to back is refused
      await expect(
        createReservationTx(db, {
          equipmentId: RULES_EQ_DAY,
          customerId: CUSTOMER,
          startAt: localDayStart(dayKeyFromNumber(window.startDay + 1)),
          endAt: localDayStart(dayKeyFromNumber(window.startDay + 2)),
          note: `${RUN_ID}:day-buffer-blocked`,
        }),
      ).rejects.toBeInstanceOf(BookingConflictError);
    });
  });
});

describe("getBusyRanges", () => {
  it("returns active windows inside the requested range and nothing outside it", async () => {
    const window = dayWindow(2);
    claimSlot();

    await createReservationTx(db, {
      equipmentId: EQ_DAY,
      customerId: CUSTOMER,
      startAt: window.startAt,
      endAt: window.endAt,
      note: `${RUN_ID}:busy-ranges`,
    });

    const inside = await getBusyRanges(
      EQ_DAY,
      new Date(window.startAt.getTime() - DAY_MS),
      new Date(window.endAt.getTime() + DAY_MS),
    );
    expect(inside).toHaveLength(1);
    expect(inside[0].startAt.getTime()).toBe(window.startAt.getTime());
    expect(inside[0].endAt.getTime()).toBe(window.endAt.getTime());

    // a window that only touches the end boundary must not match
    const touching = await getBusyRanges(
      EQ_DAY,
      window.endAt,
      new Date(window.endAt.getTime() + DAY_MS),
    );
    expect(touching).toHaveLength(0);

    // other equipment is unaffected
    const otherEquipment = await getBusyRanges(
      EQ_HOUR,
      new Date(window.startAt.getTime() - DAY_MS),
      new Date(window.endAt.getTime() + DAY_MS),
    );
    expect(otherEquipment).toHaveLength(0);

    // an empty or reversed range is answered without hitting the database
    expect(await getBusyRanges(EQ_DAY, window.endAt, window.startAt)).toHaveLength(0);
  });
});
