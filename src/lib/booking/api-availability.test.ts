import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray, like } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, availabilityRules, reservations } from "@/db/schema";
import { GET } from "@/app/api/availability/route";
import { MAX_WINDOW_MS } from "./availability";
import { DAY_MS, dayKeyFromNumber, dayNumberFromKey, localDayStart } from "./price";
import type { DayRule } from "./rules";
import { createReservationTx } from "./reserve";

const EQ_DAY = "eq-mini-bager";
const CUSTOMER = "user-demo-customer";
const NOTE_PREFIX = "api-test";

// Own slice of the far future so this file cannot collide with reserve.test.ts
const BASE_DAY = dayNumberFromKey("2028-03-01") + (Date.now() % 120);
const START_KEY = dayKeyFromNumber(BASE_DAY);
const END_KEY = dayKeyFromNumber(BASE_DAY + 2);
const START_AT = localDayStart(START_KEY);
const END_AT = localDayStart(END_KEY);

const RULE_ID = "rule-api-test-0";
// Own machine for rule mutations: rules are equipment wide and test files run
// in parallel forks.
const RULES_EQ = "eq-mjesalica-180";

type BusyPayload = {
  busy: Array<{ start: string; end: string }>;
  rules: DayRule[];
  from: string;
  to: string;
  clamped: boolean;
};

function call(query: Record<string, string>) {
  const params = new URLSearchParams(query);
  return GET(new Request(`http://localhost/api/availability?${params.toString()}`));
}

async function purge(): Promise<void> {
  const stale = await db
    .select({ id: reservations.id })
    .from(reservations)
    .where(like(reservations.note, `${NOTE_PREFIX}:%`));
  const ids = stale.map((row) => row.id);
  if (ids.length > 0) {
    await db.delete(auditLogs).where(inArray(auditLogs.entityId, ids));
    await db.delete(reservations).where(inArray(reservations.id, ids));
  }
  await db.delete(availabilityRules).where(eq(availabilityRules.id, RULE_ID));
}

beforeAll(async () => {
  await purge();
  await createReservationTx(db, {
    equipmentId: EQ_DAY,
    customerId: CUSTOMER,
    startAt: START_AT,
    endAt: END_AT,
    note: `${NOTE_PREFIX}:window`,
  });
});

afterAll(async () => {
  await purge();
  const client = (db as unknown as { $client?: { end?: () => Promise<void> } }).$client;
  if (client?.end) await client.end();
});

describe("GET /api/availability", () => {
  it("returns the busy window as ISO strings and nothing else", async () => {
    const response = await call({
      equipmentId: EQ_DAY,
      from: new Date(START_AT.getTime() - DAY_MS).toISOString(),
      to: new Date(END_AT.getTime() + DAY_MS).toISOString(),
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");

    const body = (await response.json()) as BusyPayload;
    expect(body.busy).toHaveLength(1);
    expect(body.busy[0].start).toBe(START_AT.toISOString());
    expect(body.busy[0].end).toBe(END_AT.toISOString());
    expect(body.clamped).toBe(false);
    expect(body.rules).toEqual([]);

    // no personal data may leak out of a public endpoint
    expect(Object.keys(body).sort()).toEqual(["busy", "clamped", "from", "rules", "to"]);
    expect(Object.keys(body.busy[0]).sort()).toEqual(["end", "start"]);
    const raw = JSON.stringify(body);
    expect(raw).not.toContain(CUSTOMER);
    expect(raw).not.toContain("pending");
    expect(raw).not.toContain(NOTE_PREFIX);
  });

  it("returns the availability rules and applies their buffer to busy windows", async () => {
    const ruleDay = dayKeyFromNumber(BASE_DAY + 20);
    const ruleStart = localDayStart(ruleDay);
    const ruleEnd = localDayStart(dayKeyFromNumber(BASE_DAY + 22));
    await createReservationTx(db, {
      equipmentId: RULES_EQ,
      customerId: CUSTOMER,
      startAt: ruleStart,
      endAt: ruleEnd,
      note: `${NOTE_PREFIX}:rules-window`,
    });

    await db.insert(availabilityRules).values({
      id: RULE_ID,
      equipmentId: RULES_EQ,
      weekday: null,
      opensAt: "08:00",
      closesAt: "16:00",
      minDurationMinutes: null,
      maxDurationMinutes: 4320,
      bufferMinutes: 60,
    });

    try {
      const response = await call({
        equipmentId: RULES_EQ,
        from: new Date(ruleStart.getTime() - 2 * DAY_MS).toISOString(),
        to: new Date(ruleEnd.getTime() + 2 * DAY_MS).toISOString(),
      });
      const body = (await response.json()) as BusyPayload;

      expect(body.rules).toEqual([
        {
          weekday: null,
          opensAt: "08:00",
          closesAt: "16:00",
          minDurationMinutes: null,
          maxDurationMinutes: 4320,
          bufferMinutes: 60,
        },
      ]);

      // one hour of dead time on each side of the stored window
      expect(body.busy).toHaveLength(1);
      expect(Date.parse(body.busy[0].start)).toBe(ruleStart.getTime() - 3_600_000);
      expect(Date.parse(body.busy[0].end)).toBe(ruleEnd.getTime() + 3_600_000);

      // rule rows must not leak ids or the equipment id
      expect(JSON.stringify(body)).not.toContain(RULE_ID);
      expect(Object.keys(body.rules[0]).sort()).toEqual([
        "bufferMinutes",
        "closesAt",
        "maxDurationMinutes",
        "minDurationMinutes",
        "opensAt",
        "weekday",
      ]);
    } finally {
      await db.delete(availabilityRules).where(eq(availabilityRules.id, RULE_ID));
    }
  });

  it("does not report windows outside the requested range", async () => {
    const response = await call({
      equipmentId: EQ_DAY,
      from: END_AT.toISOString(),
      to: new Date(END_AT.getTime() + 5 * DAY_MS).toISOString(),
    });
    const body = (await response.json()) as BusyPayload;
    expect(body.busy).toHaveLength(0);
  });

  it("clamps a window wider than six months", async () => {
    const from = new Date(START_AT.getTime() - DAY_MS);
    const response = await call({
      equipmentId: EQ_DAY,
      from: from.toISOString(),
      to: new Date(from.getTime() + 5 * 365 * DAY_MS).toISOString(),
    });
    const body = (await response.json()) as BusyPayload;
    expect(body.clamped).toBe(true);
    expect(Date.parse(body.to) - Date.parse(body.from)).toBe(MAX_WINDOW_MS);
    expect(body.busy).toHaveLength(1);
  });

  it("rejects missing, malformed and reversed parameters", async () => {
    expect((await call({ equipmentId: EQ_DAY })).status).toBe(400);
    expect(
      (await call({ equipmentId: EQ_DAY, from: "juchea", to: END_AT.toISOString() })).status,
    ).toBe(400);
    expect((await call({ from: START_AT.toISOString(), to: END_AT.toISOString() })).status).toBe(
      400,
    );
    expect(
      (
        await call({
          equipmentId: EQ_DAY,
          from: END_AT.toISOString(),
          to: START_AT.toISOString(),
        })
      ).status,
    ).toBe(400);
  });

  it("answers for unknown equipment without leaking its existence", async () => {
    const response = await call({
      equipmentId: "eq-does-not-exist",
      from: START_AT.toISOString(),
      to: END_AT.toISOString(),
    });
    expect(response.status).toBe(200);
    expect(((await response.json()) as BusyPayload).busy).toHaveLength(0);
  });

  it("hides an expired hold from the public endpoint", async () => {
    const holdStart = localDayStart(dayKeyFromNumber(BASE_DAY + 5));
    const holdEnd = localDayStart(dayKeyFromNumber(BASE_DAY + 6));
    const [hold] = await db
      .insert(reservations)
      .values({
        equipmentId: EQ_DAY,
        customerId: CUSTOMER,
        startAt: holdStart,
        endAt: holdEnd,
        status: "hold",
        pricingUnitSnapshot: "day",
        unitPriceCentsSnapshot: 4500,
        quantity: 1,
        subtotalCents: 4500,
        depositCentsSnapshot: 20000,
        totalCents: 24500,
        holdExpiresAt: new Date(Date.now() - 60_000),
        note: `${NOTE_PREFIX}:expired-hold`,
      })
      .returning();

    const expired = await call({
      equipmentId: EQ_DAY,
      from: holdStart.toISOString(),
      to: holdEnd.toISOString(),
    });
    expect(((await expired.json()) as BusyPayload).busy).toHaveLength(0);

    // The same hold, still live, must show up. Reset the status too: lazy hold
    // cancellation is equipment wide, so a booking made by another test file on
    // the same seeded machine may already have cancelled this row.
    await db
      .update(reservations)
      .set({ status: "hold", cancelledAt: null, holdExpiresAt: new Date(Date.now() + 3_600_000) })
      .where(eq(reservations.id, hold.id));

    const live = await call({
      equipmentId: EQ_DAY,
      from: holdStart.toISOString(),
      to: holdEnd.toISOString(),
    });
    expect(((await live.json()) as BusyPayload).busy).toHaveLength(1);
  });
});
