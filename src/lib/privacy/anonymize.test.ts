import "dotenv/config";
import { afterAll, describe, expect, it } from "vitest";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq, inArray } from "drizzle-orm";
import * as schema from "@/db/schema";
import { anonymizeEligibleUsers } from "./anonymize";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set (tests need the dev database)");

const client = postgres(url, { max: 1 });
const db = drizzle(client, { schema });

const RUN = `anon-test-${Date.now()}`;
const USER_A = `${RUN}-a`; // eligible for anonymization
const USER_B = `${RUN}-b`; // blocked by an active reservation
const RES_B = `${RUN}-res-b`;

const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

afterAll(async () => {
  // privacy_requests references user without cascade, so clear it first
  await db.delete(schema.reservations).where(eq(schema.reservations.id, RES_B));
  await db
    .delete(schema.privacyRequests)
    .where(inArray(schema.privacyRequests.userId, [USER_A, USER_B]));
  await db.delete(schema.user).where(inArray(schema.user.id, [USER_A, USER_B]));
  await client.end();
});

describe("anonymizeEligibleUsers", () => {
  it("anonymizes a soft deleted user past the grace period", async () => {
    await db.insert(schema.user).values({
      id: USER_A,
      name: "Test Brisani",
      email: `${USER_A}@example.com`,
      emailVerified: true,
      phone: "+385 91 000 0000",
      address: "Testna 1, Zagreb",
      deletedAt: daysAgo(40),
    });
    await db.insert(schema.userConsents).values({
      userId: USER_A,
      consentType: "terms",
      textVersion: "v1-2026-07",
      accepted: true,
      ipAddress: "10.0.0.1",
    });
    await db.insert(schema.privacyRequests).values({
      userId: USER_A,
      requestType: "erasure",
      status: "pending",
    });

    const results = await anonymizeEligibleUsers(db, { graceDays: 30 });
    const mine = results.find((r) => r.userId === USER_A);
    expect(mine?.outcome).toBe("anonymized");

    const [u] = await db
      .select()
      .from(schema.user)
      .where(eq(schema.user.id, USER_A));
    expect(u.name).toBe("Obrisani korisnik");
    expect(u.email).toBe(`anonimiziran+${USER_A}@rentbuild.invalid`);
    expect(u.phone).toBeNull();
    expect(u.address).toBeNull();
    expect(u.anonymizedAt).not.toBeNull();

    const consents = await db
      .select()
      .from(schema.userConsents)
      .where(eq(schema.userConsents.userId, USER_A));
    expect(consents.length).toBe(1); // history kept
    expect(consents[0].ipAddress).toBeNull(); // ip cleared

    const requests = await db
      .select()
      .from(schema.privacyRequests)
      .where(eq(schema.privacyRequests.userId, USER_A));
    expect(requests[0].status).toBe("completed");
  });

  it("skips a user who still has an active reservation", async () => {
    await db.insert(schema.user).values({
      id: USER_B,
      name: "Test Aktivni",
      email: `${USER_B}@example.com`,
      emailVerified: true,
      deletedAt: daysAgo(40),
    });
    await db.insert(schema.reservations).values({
      id: RES_B,
      equipmentId: "eq-mini-bager",
      customerId: USER_B,
      startAt: new Date("2029-06-01T00:00:00Z"),
      endAt: new Date("2029-06-03T00:00:00Z"),
      status: "confirmed",
      pricingUnitSnapshot: "day",
      unitPriceCentsSnapshot: 4500,
      quantity: 2,
      subtotalCents: 9000,
      totalCents: 9000,
    });

    const results = await anonymizeEligibleUsers(db, { graceDays: 30 });
    const mine = results.find((r) => r.userId === USER_B);
    expect(mine?.outcome).toBe("skipped_active_reservations");

    const [u] = await db
      .select()
      .from(schema.user)
      .where(eq(schema.user.id, USER_B));
    expect(u.anonymizedAt).toBeNull();
    expect(u.email).toBe(`${USER_B}@example.com`);
  });
});
