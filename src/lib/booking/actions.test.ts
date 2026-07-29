import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { and, eq, inArray, like } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, availabilityRules, reservations } from "@/db/schema";
import { getCurrentUser, type SessionUser } from "@/lib/session";

// The auth workstream owns the real session module, next/cache needs a request
// scope, and the mail is fire and forget (covered in notifications.test.ts), so
// all three are stubbed. Everything else hits the real database.
vi.mock("@/lib/session", () => ({ getCurrentUser: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("./notifications", () => ({ notifyReservationCreated: vi.fn() }));

const { cancelReservation, createReservation } = await import("./actions");
const { notifyReservationCreated } = await import("./notifications");
const { dayKeyFromNumber, dayNumberFromKey, localDayStart, localHourStart } = await import(
  "./price"
);

const EQ_DAY = "eq-mini-bager";
const EQ_SLUG = "mini-bager-jcb-8018";
const CUSTOMER = "user-demo-customer";
const OTHER_USER = "user-demo-provider";
const NOTE_PREFIX = "actions-test";
const RULE_ID = "rule-actions-test-0";
// Own machine for rule mutations: rules are equipment wide and test files run
// in parallel forks.
const RULES_EQ = "eq-rovokopac-3cx";
const RULES_EQ_SLUG = "rovokopac-jcb-3cx";

const customer: SessionUser = {
  id: CUSTOMER,
  name: "Ivan Horvat",
  email: "kupac@rentbuild.local",
  role: "customer",
};

// Own slice of the far future, offset per run.
const BASE_DAY = dayNumberFromKey("2029-04-01") + (Date.now() % 120);
let slotCursor = 0;

function nextWindow(lengthDays = 2) {
  const startDay = BASE_DAY + slotCursor * 10;
  slotCursor += 1;
  return {
    startDay,
    dayKey: dayKeyFromNumber(startDay),
    startAt: localDayStart(dayKeyFromNumber(startDay)),
    endAt: localDayStart(dayKeyFromNumber(startDay + lengthDays)),
  };
}

const createdIds = new Set<string>();

async function purge(): Promise<void> {
  const stale = await db
    .select({ id: reservations.id })
    .from(reservations)
    .where(like(reservations.note, `${NOTE_PREFIX}:%`));
  const ids = new Set([...stale.map((row) => row.id), ...createdIds]);
  if (ids.size > 0) {
    await db.delete(auditLogs).where(inArray(auditLogs.entityId, [...ids]));
    await db.delete(reservations).where(inArray(reservations.id, [...ids]));
  }
  await db.delete(availabilityRules).where(eq(availabilityRules.id, RULE_ID));
  createdIds.clear();
}

/** createReservation does not take a note, so tag rows afterwards. */
async function tag(reservationId: string, label: string): Promise<void> {
  createdIds.add(reservationId);
  await db
    .update(reservations)
    .set({ note: `${NOTE_PREFIX}:${label}` })
    .where(eq(reservations.id, reservationId));
}

function loggedIn(user: SessionUser | null): void {
  vi.mocked(getCurrentUser).mockResolvedValue(user);
}

beforeAll(async () => {
  await purge();
});

beforeEach(() => {
  loggedIn(customer);
  vi.mocked(notifyReservationCreated).mockClear();
});

afterAll(async () => {
  await purge();
  const client = (db as unknown as { $client?: { end?: () => Promise<void> } }).$client;
  if (client?.end) await client.end();
});

describe("createReservation", () => {
  it("asks a logged out visitor to sign in and come back to the anchor", async () => {
    loggedIn(null);
    const window = nextWindow();

    const result = await createReservation({
      equipmentId: EQ_DAY,
      slug: EQ_SLUG,
      startAt: window.startAt.toISOString(),
      endAt: window.endAt.toISOString(),
    });

    expect(result).toEqual({
      ok: false,
      error: "auth",
      redirectTo: `/prijava?redirect=/oprema/${EQ_SLUG}%23rezervacija`,
    });
  });

  it("rejects malformed input before touching the session or the database", async () => {
    const result = await createReservation({
      equipmentId: EQ_DAY,
      slug: EQ_SLUG,
      startAt: "sutra ujutro",
      endAt: "",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("validation");
  });

  it("creates a pending reservation for a signed in customer", async () => {
    const window = nextWindow(3);

    const result = await createReservation({
      equipmentId: EQ_DAY,
      slug: EQ_SLUG,
      startAt: window.startAt.toISOString(),
      endAt: window.endAt.toISOString(),
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    await tag(result.reservationId, "created");

    const [row] = await db
      .select()
      .from(reservations)
      .where(eq(reservations.id, result.reservationId));
    expect(row.status).toBe("pending");
    expect(row.customerId).toBe(CUSTOMER);
    expect(row.quantity).toBe(3);
    expect(row.totalCents).toBe(3 * 4500 + 20000);

    // the provider notification fires after the transaction committed
    expect(vi.mocked(notifyReservationCreated)).toHaveBeenCalledWith(result.reservationId);
  });

  it("maps an overlapping window to a friendly Croatian conflict message", async () => {
    const window = nextWindow(2);

    const first = await createReservation({
      equipmentId: EQ_DAY,
      slug: EQ_SLUG,
      startAt: window.startAt.toISOString(),
      endAt: window.endAt.toISOString(),
    });
    expect(first.ok).toBe(true);
    if (first.ok) await tag(first.reservationId, "conflict-winner");

    const second = await createReservation({
      equipmentId: EQ_DAY,
      slug: EQ_SLUG,
      startAt: window.startAt.toISOString(),
      endAt: window.endAt.toISOString(),
    });
    expect(second).toEqual({
      ok: false,
      error: "conflict",
      message: "Termin je upravo zauzet. Odaberi drugi termin.",
    });
  });

  it("refuses a window that is not aligned to the pricing unit", async () => {
    const window = nextWindow(1);

    const result = await createReservation({
      equipmentId: EQ_DAY,
      slug: EQ_SLUG,
      startAt: localHourStart(window.dayKey, 9).toISOString(),
      endAt: localHourStart(window.dayKey, 17).toISOString(),
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("validation");
      expect("message" in result && result.message).toContain("ponoć");
    }
  });

  it("refuses unknown equipment", async () => {
    const window = nextWindow(1);
    const result = await createReservation({
      equipmentId: "eq-does-not-exist",
      slug: "nema-ga",
      startAt: window.startAt.toISOString(),
      endAt: window.endAt.toISOString(),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("unavailable");
    expect(vi.mocked(notifyReservationCreated)).not.toHaveBeenCalled();
  });

  it("maps an availability rule violation to error 'rules' with its message", async () => {
    const window = nextWindow(1);

    await db.insert(availabilityRules).values({
      id: RULE_ID,
      equipmentId: RULES_EQ,
      weekday: null,
      opensAt: null,
      closesAt: null,
      minDurationMinutes: 2880, // two days minimum
      maxDurationMinutes: null,
      bufferMinutes: 0,
    });

    try {
      const result = await createReservation({
        equipmentId: RULES_EQ,
        slug: RULES_EQ_SLUG,
        startAt: window.startAt.toISOString(),
        endAt: localDayStart(dayKeyFromNumber(window.startDay + 1)).toISOString(),
      });

      expect(result).toEqual({
        ok: false,
        error: "rules",
        message: "Najkraći najam je 2 dana.",
      });
      expect(vi.mocked(notifyReservationCreated)).not.toHaveBeenCalled();
    } finally {
      await db.delete(availabilityRules).where(eq(availabilityRules.id, RULE_ID));
    }
  });
});

describe("cancelReservation", () => {
  it("asks a logged out visitor to sign in", async () => {
    loggedIn(null);
    const result = await cancelReservation("whatever");
    expect(result).toEqual({
      ok: false,
      error: "auth",
      redirectTo: "/prijava?redirect=/moje-rezervacije",
    });
  });

  it("reports an unknown id as not found", async () => {
    const result = await cancelReservation("res-does-not-exist");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("not_found");
  });

  it("cancels the owner's future reservation and frees the window", async () => {
    const window = nextWindow(2);

    const created = await createReservation({
      equipmentId: EQ_DAY,
      slug: EQ_SLUG,
      startAt: window.startAt.toISOString(),
      endAt: window.endAt.toISOString(),
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    await tag(created.reservationId, "to-cancel");

    const cancelled = await cancelReservation(created.reservationId);
    expect(cancelled).toEqual({ ok: true });

    const [row] = await db
      .select({ status: reservations.status, cancelledAt: reservations.cancelledAt })
      .from(reservations)
      .where(eq(reservations.id, created.reservationId));
    expect(row.status).toBe("cancelled");
    expect(row.cancelledAt).toBeInstanceOf(Date);

    const logs = await db
      .select({ eventType: auditLogs.eventType })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.entityId, created.reservationId),
          eq(auditLogs.eventType, "reservation.cancelled"),
        ),
      );
    expect(logs).toHaveLength(1);

    // the same window can be booked again
    const again = await createReservation({
      equipmentId: EQ_DAY,
      slug: EQ_SLUG,
      startAt: window.startAt.toISOString(),
      endAt: window.endAt.toISOString(),
    });
    expect(again.ok).toBe(true);
    if (again.ok) await tag(again.reservationId, "after-cancel");

    // and a second cancel of the already cancelled row is refused
    const twice = await cancelReservation(created.reservationId);
    expect(twice.ok).toBe(false);
    if (!twice.ok) expect(twice.error).toBe("too_late");
  });

  it("refuses to cancel somebody else's reservation", async () => {
    const window = nextWindow(2);

    const created = await createReservation({
      equipmentId: EQ_DAY,
      slug: EQ_SLUG,
      startAt: window.startAt.toISOString(),
      endAt: window.endAt.toISOString(),
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    await tag(created.reservationId, "not-yours");

    loggedIn({
      id: OTHER_USER,
      name: "Cirijevi bageri d.o.o.",
      email: "provider@rentbuild.local",
      role: "provider",
    });

    const result = await cancelReservation(created.reservationId);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("forbidden");

    const [row] = await db
      .select({ status: reservations.status })
      .from(reservations)
      .where(eq(reservations.id, created.reservationId));
    expect(row.status).toBe("pending");
  });

  it("refuses to cancel a rental that already started", async () => {
    const startAt = new Date(Date.now() - 2 * 86_400_000);
    const endAt = new Date(Date.now() - 86_400_000);

    const [past] = await db
      .insert(reservations)
      .values({
        equipmentId: EQ_DAY,
        customerId: CUSTOMER,
        startAt,
        endAt,
        status: "confirmed",
        pricingUnitSnapshot: "day",
        unitPriceCentsSnapshot: 4500,
        quantity: 1,
        subtotalCents: 4500,
        depositCentsSnapshot: 20000,
        totalCents: 24500,
        note: `${NOTE_PREFIX}:already-started`,
      })
      .returning({ id: reservations.id });
    createdIds.add(past.id);

    const result = await cancelReservation(past.id);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("too_late");
  });
});
