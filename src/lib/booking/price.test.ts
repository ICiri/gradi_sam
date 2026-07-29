import "dotenv/config";
import { describe, expect, it } from "vitest";
import { fromZonedTime } from "date-fns-tz";
import { APP_TZ } from "@/lib/format";
import {
  calcQuote,
  dayKeyFromNumber,
  dayNumberFromKey,
  formatQuantity,
  HOUR_MS,
  localDayKey,
  localDayNumber,
  localDayStart,
  localHourStart,
  MAX_DAYS,
  MAX_HOURS,
  QuoteError,
  tryCalcQuote,
} from "./price";

const DAY_EQ = { pricingUnit: "day" as const, priceCents: 4500, depositCents: 20000 };
const HOUR_EQ = { pricingUnit: "hour" as const, priceCents: 1800, depositCents: 10000 };

/** Local wall clock string in Europe/Zagreb -> UTC instant. */
function zg(local: string): Date {
  return fromZonedTime(local, APP_TZ);
}

function code(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    if (error instanceof QuoteError) return error.code;
    throw error;
  }
  return "no-error";
}

describe("calcQuote: day pricing", () => {
  it("counts a plain single day as 1", () => {
    const quote = calcQuote({
      ...DAY_EQ,
      startAt: zg("2027-05-10T00:00:00"),
      endAt: zg("2027-05-11T00:00:00"),
    });
    expect(quote.quantity).toBe(1);
    expect(quote.subtotalCents).toBe(4500);
    expect(quote.depositCents).toBe(20000);
    expect(quote.totalCents).toBe(24500);
  });

  it("counts calendar days, not 24 hour chunks", () => {
    const quote = calcQuote({
      ...DAY_EQ,
      startAt: zg("2027-05-10T00:00:00"),
      endAt: zg("2027-05-13T00:00:00"),
    });
    expect(quote.quantity).toBe(3);
    expect(quote.subtotalCents).toBe(3 * 4500);
    expect(quote.totalCents).toBe(3 * 4500 + 20000);
  });

  it("DST spring forward: 2026-03-29 is 23 real hours but still 1 rental day", () => {
    const start = zg("2026-03-29T00:00:00");
    const end = zg("2026-03-30T00:00:00");
    // sanity: the calendar day really is short
    expect(end.getTime() - start.getTime()).toBe(23 * HOUR_MS);
    expect(start.toISOString()).toBe("2026-03-28T23:00:00.000Z");
    expect(end.toISOString()).toBe("2026-03-29T22:00:00.000Z");

    const quote = calcQuote({ ...DAY_EQ, startAt: start, endAt: end });
    expect(quote.quantity).toBe(1);
    expect(quote.subtotalCents).toBe(4500);
  });

  it("DST fall back: 2026-10-25 is 25 real hours but still 1 rental day", () => {
    const start = zg("2026-10-25T00:00:00");
    const end = zg("2026-10-26T00:00:00");
    expect(end.getTime() - start.getTime()).toBe(25 * HOUR_MS);

    const quote = calcQuote({ ...DAY_EQ, startAt: start, endAt: end });
    expect(quote.quantity).toBe(1);
    expect(quote.subtotalCents).toBe(4500);
  });

  it("a window spanning spring forward is billed by calendar days", () => {
    const start = zg("2026-03-27T00:00:00");
    const end = zg("2026-04-01T00:00:00");
    // 5 calendar days, 119 real hours
    expect(end.getTime() - start.getTime()).toBe(119 * HOUR_MS);
    expect(calcQuote({ ...DAY_EQ, startAt: start, endAt: end }).quantity).toBe(5);
  });

  it("a window spanning fall back is billed by calendar days", () => {
    const start = zg("2026-10-23T00:00:00");
    const end = zg("2026-10-28T00:00:00");
    expect(end.getTime() - start.getTime()).toBe(121 * HOUR_MS);
    expect(calcQuote({ ...DAY_EQ, startAt: start, endAt: end }).quantity).toBe(5);
  });

  it("rejects a window that does not start at local midnight", () => {
    expect(
      code(() =>
        calcQuote({
          ...DAY_EQ,
          startAt: zg("2027-05-10T08:00:00"),
          endAt: zg("2027-05-11T00:00:00"),
        }),
      ),
    ).toBe("unaligned_day");
  });

  it("rejects a window that does not end at local midnight", () => {
    expect(
      code(() =>
        calcQuote({
          ...DAY_EQ,
          startAt: zg("2027-05-10T00:00:00"),
          endAt: zg("2027-05-11T17:00:00"),
        }),
      ),
    ).toBe("unaligned_day");
  });

  it("rejects UTC midnight that is not local midnight", () => {
    // 2027-05-10T00:00Z is 02:00 local in Zagreb summer time
    expect(
      code(() =>
        calcQuote({
          ...DAY_EQ,
          startAt: new Date("2027-05-10T00:00:00.000Z"),
          endAt: new Date("2027-05-11T00:00:00.000Z"),
        }),
      ),
    ).toBe("unaligned_day");
  });

  it("allows exactly MAX_DAYS and rejects one more", () => {
    const start = zg("2027-05-01T00:00:00");
    const okEnd = localDayStart(dayKeyFromNumber(localDayNumber(start) + MAX_DAYS));
    expect(calcQuote({ ...DAY_EQ, startAt: start, endAt: okEnd }).quantity).toBe(MAX_DAYS);

    const tooLong = localDayStart(dayKeyFromNumber(localDayNumber(start) + MAX_DAYS + 1));
    expect(code(() => calcQuote({ ...DAY_EQ, startAt: start, endAt: tooLong }))).toBe("too_long");
  });
});

describe("calcQuote: hour pricing", () => {
  it("counts whole hours", () => {
    const quote = calcQuote({
      ...HOUR_EQ,
      startAt: zg("2027-05-10T08:00:00"),
      endAt: zg("2027-05-10T12:00:00"),
    });
    expect(quote.quantity).toBe(4);
    expect(quote.subtotalCents).toBe(4 * 1800);
    expect(quote.totalCents).toBe(4 * 1800 + 10000);
  });

  it("counts a single hour", () => {
    expect(
      calcQuote({
        ...HOUR_EQ,
        startAt: zg("2027-05-10T07:00:00"),
        endAt: zg("2027-05-10T08:00:00"),
      }).quantity,
    ).toBe(1);
  });

  it("bills real elapsed hours across spring forward, not wall clock labels", () => {
    // 01:00 local -> 04:00 local on the short day is only 2 real hours
    const start = zg("2026-03-29T01:00:00");
    const end = zg("2026-03-29T04:00:00");
    expect(end.getTime() - start.getTime()).toBe(2 * HOUR_MS);
    expect(calcQuote({ ...HOUR_EQ, startAt: start, endAt: end }).quantity).toBe(2);
  });

  it("bills real elapsed hours across fall back", () => {
    // 01:00 local -> 04:00 local on the long day is 4 real hours
    const start = zg("2026-10-25T01:00:00");
    const end = zg("2026-10-25T04:00:00");
    expect(end.getTime() - start.getTime()).toBe(4 * HOUR_MS);
    expect(calcQuote({ ...HOUR_EQ, startAt: start, endAt: end }).quantity).toBe(4);
  });

  it("rejects half hours", () => {
    expect(
      code(() =>
        calcQuote({
          ...HOUR_EQ,
          startAt: zg("2027-05-10T08:30:00"),
          endAt: zg("2027-05-10T12:00:00"),
        }),
      ),
    ).toBe("unaligned_hour");
    expect(
      code(() =>
        calcQuote({
          ...HOUR_EQ,
          startAt: zg("2027-05-10T08:00:00"),
          endAt: zg("2027-05-10T12:45:00"),
        }),
      ),
    ).toBe("unaligned_hour");
  });

  it("allows exactly MAX_HOURS and rejects one more", () => {
    const start = zg("2027-05-10T08:00:00");
    const okEnd = new Date(start.getTime() + MAX_HOURS * HOUR_MS);
    expect(calcQuote({ ...HOUR_EQ, startAt: start, endAt: okEnd }).quantity).toBe(MAX_HOURS);

    const tooLong = new Date(start.getTime() + (MAX_HOURS + 1) * HOUR_MS);
    expect(code(() => calcQuote({ ...HOUR_EQ, startAt: start, endAt: tooLong }))).toBe("too_long");
  });
});

describe("calcQuote: guard rails", () => {
  it("rejects an empty window", () => {
    const at = zg("2027-05-10T00:00:00");
    expect(code(() => calcQuote({ ...DAY_EQ, startAt: at, endAt: at }))).toBe("not_positive");
  });

  it("rejects a reversed window", () => {
    expect(
      code(() =>
        calcQuote({
          ...DAY_EQ,
          startAt: zg("2027-05-12T00:00:00"),
          endAt: zg("2027-05-10T00:00:00"),
        }),
      ),
    ).toBe("not_positive");
  });

  it("rejects invalid dates", () => {
    expect(
      code(() =>
        calcQuote({ ...DAY_EQ, startAt: new Date("nonsense"), endAt: zg("2027-05-10T00:00:00") }),
      ),
    ).toBe("invalid_date");
  });

  it("rejects nonsense prices", () => {
    expect(
      code(() =>
        calcQuote({
          pricingUnit: "day",
          priceCents: -1,
          depositCents: 0,
          startAt: zg("2027-05-10T00:00:00"),
          endAt: zg("2027-05-11T00:00:00"),
        }),
      ),
    ).toBe("invalid_price");
    expect(
      code(() =>
        calcQuote({
          pricingUnit: "day",
          priceCents: 4500.5,
          depositCents: 0,
          startAt: zg("2027-05-10T00:00:00"),
          endAt: zg("2027-05-11T00:00:00"),
        }),
      ),
    ).toBe("invalid_price");
  });

  it("zero deposit means total equals subtotal", () => {
    const quote = calcQuote({
      pricingUnit: "day",
      priceCents: 1200,
      depositCents: 0,
      startAt: zg("2027-05-10T00:00:00"),
      endAt: zg("2027-05-12T00:00:00"),
    });
    expect(quote.totalCents).toBe(2400);
    expect(quote.depositCents).toBe(0);
  });

  it("tryCalcQuote returns data instead of throwing", () => {
    const bad = tryCalcQuote({
      ...DAY_EQ,
      startAt: zg("2027-05-10T09:00:00"),
      endAt: zg("2027-05-11T00:00:00"),
    });
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.code).toBe("unaligned_day");
      expect(bad.message).toContain("ponoć");
    }

    const good = tryCalcQuote({
      ...DAY_EQ,
      startAt: zg("2027-05-10T00:00:00"),
      endAt: zg("2027-05-11T00:00:00"),
    });
    expect(good.ok).toBe(true);
  });
});

describe("local time helpers", () => {
  it("maps instants to the local calendar day", () => {
    // 22:30 UTC in summer is already the next day in Zagreb
    expect(localDayKey(new Date("2027-07-10T22:30:00.000Z"))).toBe("2027-07-11");
    expect(localDayKey(new Date("2027-07-10T21:30:00.000Z"))).toBe("2027-07-10");
  });

  it("day numbers round trip through day keys", () => {
    expect(dayKeyFromNumber(dayNumberFromKey("2026-03-29"))).toBe("2026-03-29");
    expect(dayNumberFromKey("2026-03-30") - dayNumberFromKey("2026-03-29")).toBe(1);
  });

  it("localDayStart lands on local midnight on both sides of a DST switch", () => {
    expect(localDayStart("2026-03-29").toISOString()).toBe("2026-03-28T23:00:00.000Z");
    expect(localDayStart("2026-01-15").toISOString()).toBe("2026-01-14T23:00:00.000Z");
    expect(localDayStart("2026-07-15").toISOString()).toBe("2026-07-14T22:00:00.000Z");
  });

  it("localHourStart builds slot boundaries in local time", () => {
    expect(localHourStart("2026-07-15", 7).toISOString()).toBe("2026-07-15T05:00:00.000Z");
    expect(localHourStart("2026-01-15", 7).toISOString()).toBe("2026-01-15T06:00:00.000Z");
  });
});

describe("Croatian quantity wording", () => {
  it("declines dan and sat", () => {
    expect(formatQuantity(1, "day")).toBe("1 dan");
    expect(formatQuantity(2, "day")).toBe("2 dana");
    expect(formatQuantity(5, "day")).toBe("5 dana");
    expect(formatQuantity(21, "day")).toBe("21 dan");
    expect(formatQuantity(11, "day")).toBe("11 dana");

    expect(formatQuantity(1, "hour")).toBe("1 sat");
    expect(formatQuantity(2, "hour")).toBe("2 sata");
    expect(formatQuantity(4, "hour")).toBe("4 sata");
    expect(formatQuantity(5, "hour")).toBe("5 sati");
    expect(formatQuantity(11, "hour")).toBe("11 sati");
    expect(formatQuantity(21, "hour")).toBe("21 sat");
    expect(formatQuantity(22, "hour")).toBe("22 sata");
  });
});
