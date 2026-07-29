import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq, inArray, like } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, reservations } from "@/db/schema";
import { sendMailSafely } from "@/lib/email";

// Only the transport is stubbed. Everything the mail says is loaded from the
// real database, which is the whole point of the "reservation id in" contract.
vi.mock("@/lib/email", () => ({ sendMailSafely: vi.fn(async () => true) }));

const { sendReservationCreated, sendReservationDecision } = await import("./notifications");
const { dayKeyFromNumber, dayNumberFromKey, localDayStart, localHourStart } = await import(
  "./price"
);
const { createReservationTx } = await import("./reserve");

const EQ_DAY = "eq-mini-bager";
const EQ_HOUR = "eq-vilicar-diesel";
const CUSTOMER = "user-demo-customer";
const PROVIDER_EMAIL = "provider@rentbuild.local";
const CUSTOMER_EMAIL = "kupac@rentbuild.local";
const NOTE_PREFIX = "mail-test";

const BASE_DAY = dayNumberFromKey("2030-05-01") + (Date.now() % 120);
let slotCursor = 0;

function nextDay(): { startDay: number; dayKey: string } {
  const startDay = BASE_DAY + slotCursor * 10;
  slotCursor += 1;
  return { startDay, dayKey: dayKeyFromNumber(startDay) };
}

function lastMail() {
  const calls = vi.mocked(sendMailSafely).mock.calls;
  return calls[calls.length - 1]?.[0];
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
}

beforeAll(async () => {
  await purge();
});

beforeEach(() => {
  vi.mocked(sendMailSafely).mockClear();
});

afterAll(async () => {
  await purge();
  const client = (db as unknown as { $client?: { end?: () => Promise<void> } }).$client;
  if (client?.end) await client.end();
});

describe("sendReservationCreated", () => {
  it("mails the provider with the equipment, term, quantity and total", async () => {
    const day = nextDay();
    const created = await createReservationTx(db, {
      equipmentId: EQ_DAY,
      customerId: CUSTOMER,
      startAt: localDayStart(day.dayKey),
      endAt: localDayStart(dayKeyFromNumber(day.startDay + 3)),
      note: `${NOTE_PREFIX}:created`,
    });

    await expect(sendReservationCreated(created.id)).resolves.toBe(true);

    const mail = lastMail();
    expect(mail?.to).toBe(PROVIDER_EMAIL);
    expect(mail?.subject).toBe("Novi zahtjev za rezervaciju: Mini bager JCB 8018");
    expect(mail?.text).toContain("Stroj: Mini bager JCB 8018");
    expect(mail?.text).toContain("Trajanje: 3 dana");
    expect(mail?.text).toContain("Ukupno:");
    expect(mail?.text).toContain("Uključen polog:");
    expect(mail?.text).toContain("Preuzimanje: Zagreb, Jankomir");
    expect(mail?.text).toContain("RentBuild, najam građevinske opreme");
    // the provider gets no customer personal data by mail
    expect(mail?.text).not.toContain(CUSTOMER_EMAIL);
    expect(mail?.text).not.toContain("Ivan Horvat");
    // house style: no dashes anywhere in the copy
    expect(mail?.text ?? "").not.toMatch(/[\u2010-\u2015\u2212]/);
    expect(mail?.subject ?? "").not.toMatch(/[\u2010-\u2015\u2212]/);
  });

  it("shows an hourly term as a clock window", async () => {
    const day = nextDay();
    const created = await createReservationTx(db, {
      equipmentId: EQ_HOUR,
      customerId: CUSTOMER,
      startAt: localHourStart(day.dayKey, 8),
      endAt: localHourStart(day.dayKey, 12),
      note: `${NOTE_PREFIX}:hourly`,
    });

    await sendReservationCreated(created.id);

    const mail = lastMail();
    expect(mail?.text).toContain("08:00 do 12:00");
    expect(mail?.text).toContain("Trajanje: 4 sata");
  });

  it("does not send anything for an unknown reservation", async () => {
    await expect(sendReservationCreated("res-does-not-exist")).resolves.toBe(false);
    expect(vi.mocked(sendMailSafely)).not.toHaveBeenCalled();
  });
});

describe("sendReservationDecision", () => {
  it("tells the customer the request was confirmed", async () => {
    const day = nextDay();
    const created = await createReservationTx(db, {
      equipmentId: EQ_DAY,
      customerId: CUSTOMER,
      startAt: localDayStart(day.dayKey),
      endAt: localDayStart(dayKeyFromNumber(day.startDay + 1)),
      note: `${NOTE_PREFIX}:confirmed`,
    });
    await db
      .update(reservations)
      .set({ status: "confirmed" })
      .where(eq(reservations.id, created.id));

    await expect(sendReservationDecision(created.id, "confirmed")).resolves.toBe(true);

    const mail = lastMail();
    expect(mail?.to).toBe(CUSTOMER_EMAIL);
    expect(mail?.subject).toBe("Rezervacija je potvrđena: Mini bager JCB 8018");
    expect(mail?.text).toContain("Pozdrav Ivan Horvat,");
    expect(mail?.text).toContain("Cirijevi bageri d.o.o. potvrdio je tvoju rezervaciju.");
    expect(mail?.text).toContain("Plaćanje je kod preuzimanja, bez naplate online.");
    expect(mail?.text).toContain("Trajanje: 1 dan");
    expect(mail?.text ?? "").not.toMatch(/[\u2010-\u2015\u2212]/);
  });

  it("tells the customer the request was rejected and the term is free again", async () => {
    const day = nextDay();
    const created = await createReservationTx(db, {
      equipmentId: EQ_DAY,
      customerId: CUSTOMER,
      startAt: localDayStart(day.dayKey),
      endAt: localDayStart(dayKeyFromNumber(day.startDay + 1)),
      note: `${NOTE_PREFIX}:rejected`,
    });

    await sendReservationDecision(created.id, "rejected");

    const mail = lastMail();
    expect(mail?.to).toBe(CUSTOMER_EMAIL);
    expect(mail?.subject).toBe("Rezervacija je odbijena: Mini bager JCB 8018");
    expect(mail?.text).toContain("nije mogao prihvatiti tvoju rezervaciju");
    expect(mail?.text).toContain("Termin je ponovno slobodan");
    expect(mail?.text ?? "").not.toMatch(/[\u2010-\u2015\u2212]/);
  });

  it("does not send anything for an unknown reservation", async () => {
    await expect(sendReservationDecision("res-does-not-exist", "confirmed")).resolves.toBe(false);
    expect(vi.mocked(sendMailSafely)).not.toHaveBeenCalled();
  });
});
