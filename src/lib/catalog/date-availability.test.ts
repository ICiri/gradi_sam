import { describe, expect, it } from "vitest";
import { localHourStart } from "@/lib/booking/price";
import type { DayRule } from "@/lib/booking/rules-core";
import {
  equipmentMatchesDateRange,
  parseCatalogDateRange,
  singleCatalogDay,
} from "./date-availability";

const NOW = new Date("2026-08-03T08:00:00.000Z");
const OPEN_RULE: DayRule = {
  weekday: null,
  opensAt: "07:00",
  closesAt: "17:00",
  minDurationMinutes: 60,
  maxDurationMinutes: null,
  bufferMinutes: 0,
};

describe("parseCatalogDateRange", () => {
  it("returns no filter when both fields are empty", () => {
    expect(parseCatalogDateRange("", "", NOW)).toEqual({ range: null, error: null });
  });

  it("treats one supplied date as a single calendar day", () => {
    const result = parseCatalogDateRange("2026-08-10", "", NOW);
    expect(result.error).toBeNull();
    expect(result.range?.dayKeys).toEqual(["2026-08-10"]);
  });

  it("rejects reversed and past ranges", () => {
    expect(parseCatalogDateRange("2026-08-10", "2026-08-09", NOW).error?.code).toBe(
      "reversed",
    );
    expect(parseCatalogDateRange("2026-08-02", "2026-08-03", NOW).error?.code).toBe(
      "past",
    );
  });

  it("rejects dates beyond the catalogue horizon", () => {
    expect(parseCatalogDateRange("2027-03-01", "2027-03-02", NOW).error?.code).toBe(
      "too_far",
    );
  });

  it("uses Zagreb calendar days across spring DST", () => {
    const result = parseCatalogDateRange(
      "2027-03-28",
      "2027-03-28",
      new Date("2027-03-01T12:00:00.000Z"),
    );
    expect(result.error).toBeNull();
    if (!result.range) throw new Error("Expected valid range");
    expect(result.range.to.getTime() - result.range.from.getTime()).toBe(
      23 * 60 * 60 * 1000,
    );
    expect(result.range.dayKeys).toEqual(["2027-03-28"]);
  });
});

describe("equipmentMatchesDateRange", () => {
  it("requires a daily machine to be free for the complete inclusive day range", () => {
    const parsed = parseCatalogDateRange("2026-08-10", "2026-08-11", NOW);
    if (!parsed.range) throw new Error("Expected valid range");

    expect(
      equipmentMatchesDateRange({
        pricingUnit: "day",
        rules: [OPEN_RULE],
        busy: [],
        range: parsed.range,
      }),
    ).toBe(true);

    expect(
      equipmentMatchesDateRange({
        pricingUnit: "day",
        rules: [OPEN_RULE],
        busy: [
          {
            startAt: localHourStart("2026-08-11", 9),
            endAt: localHourStart("2026-08-11", 10),
          },
        ],
        range: parsed.range,
      }),
    ).toBe(false);
  });

  it("requires one contiguous minimum-duration hourly slot on each selected date", () => {
    const range = singleCatalogDay("2026-08-10");
    const twoHourRule: DayRule = {
      ...OPEN_RULE,
      closesAt: "10:00",
      minDurationMinutes: 120,
    };

    expect(
      equipmentMatchesDateRange({
        pricingUnit: "hour",
        rules: [twoHourRule],
        busy: [
          {
            startAt: localHourStart("2026-08-10", 7),
            endAt: localHourStart("2026-08-10", 8),
          },
        ],
        range,
      }),
    ).toBe(true);

    expect(
      equipmentMatchesDateRange({
        pricingUnit: "hour",
        rules: [twoHourRule],
        busy: [
          {
            startAt: localHourStart("2026-08-10", 7),
            endAt: localHourStart("2026-08-10", 9),
          },
        ],
        range,
      }),
    ).toBe(false);
  });

  it("rejects hourly ranges when any selected date is closed", () => {
    const parsed = parseCatalogDateRange("2026-08-10", "2026-08-11", NOW);
    if (!parsed.range) throw new Error("Expected valid range");
    const closedTuesday: DayRule = {
      ...OPEN_RULE,
      weekday: 2,
      opensAt: "09:00",
      closesAt: "09:00",
    };

    expect(
      equipmentMatchesDateRange({
        pricingUnit: "hour",
        rules: [OPEN_RULE, closedTuesday],
        busy: [],
        range: parsed.range,
      }),
    ).toBe(false);
  });
});
