import "dotenv/config";
import { describe, expect, it } from "vitest";
import {
  bufferForInstant,
  checkAgainstRules,
  DEFAULT_CLOSES_AT,
  DEFAULT_OPENS_AT,
  endMinutesWithinDay,
  formatHhMm,
  inflateBusyRanges,
  MAX_BUFFER_MINUTES,
  maxBufferMinutes,
  MINUTES_PER_DAY,
  parseHhMm,
  resolveDayWindow,
  resolveDurationLimits,
  slotBoundsForWindow,
  slotHoursForWindow,
  wallMinutes,
  weekdayOfDayKey,
  type DayRule,
} from "./rules-core";
import { localDayStart, localHourStart } from "./price";

function rule(overrides: Partial<DayRule> = {}): DayRule {
  return {
    weekday: null,
    opensAt: null,
    closesAt: null,
    minDurationMinutes: null,
    maxDurationMinutes: null,
    bufferMinutes: 0,
    ...overrides,
  };
}

// 2027-05-10 is a Monday, 2027-05-15 a Saturday, 2027-05-16 a Sunday.
const MONDAY = "2027-05-10";
const SATURDAY = "2027-05-15";
const SUNDAY = "2027-05-16";

describe("time parsing", () => {
  it("parses HH:mm and rejects rubbish", () => {
    expect(parseHhMm("07:00")).toBe(420);
    expect(parseHhMm("7:30")).toBe(450);
    expect(parseHhMm("24:00")).toBe(MINUTES_PER_DAY);
    expect(parseHhMm("00:00")).toBe(0);
    expect(parseHhMm("23:59")).toBe(1439);

    expect(parseHhMm(null)).toBeNull();
    expect(parseHhMm(undefined)).toBeNull();
    expect(parseHhMm("")).toBeNull();
    expect(parseHhMm("7")).toBeNull();
    expect(parseHhMm("07:60")).toBeNull();
    expect(parseHhMm("25:00")).toBeNull();
    expect(parseHhMm("podne")).toBeNull();
  });

  it("formats minutes back to HH:mm", () => {
    expect(formatHhMm(420)).toBe("07:00");
    expect(formatHhMm(450)).toBe("07:30");
    expect(formatHhMm(0)).toBe("00:00");
    expect(formatHhMm(MINUTES_PER_DAY)).toBe("24:00");
  });

  it("knows the weekday numbering the schema uses", () => {
    expect(weekdayOfDayKey(SUNDAY)).toBe(0);
    expect(weekdayOfDayKey(MONDAY)).toBe(1);
    expect(weekdayOfDayKey(SATURDAY)).toBe(6);
    expect(weekdayOfDayKey("1970-01-01")).toBe(4); // a Thursday
  });

  it("reads wall clock minutes, not elapsed minutes", () => {
    expect(wallMinutes(localHourStart(MONDAY, 8))).toBe(480);
    // on the short DST day 07:00 local is only 6 elapsed hours after midnight,
    // but the wall clock still says 07:00
    expect(wallMinutes(localHourStart("2026-03-29", 7))).toBe(420);
    expect(endMinutesWithinDay(localHourStart(MONDAY, 12), MONDAY)).toBe(720);
    // the next local midnight reads as end of day, not as 0
    expect(endMinutesWithinDay(localDayStart("2027-05-11"), MONDAY)).toBe(MINUTES_PER_DAY);
  });
});

describe("resolveDayWindow specificity", () => {
  it("falls back to the built in working hours with no rules", () => {
    const window = resolveDayWindow([], MONDAY);
    expect(window.source).toBe("fallback");
    expect(window.opensAt).toBe(DEFAULT_OPENS_AT);
    expect(window.closesAt).toBe(DEFAULT_CLOSES_AT);
    expect(window.bufferMinutes).toBe(0);
    expect(window.minDurationMinutes).toBeNull();
    expect(window.maxDurationMinutes).toBeNull();
    expect(window.closed).toBe(false);
  });

  it("uses the null weekday rule as the default for every day", () => {
    const rules = [rule({ opensAt: "06:00", closesAt: "20:00", bufferMinutes: 15 })];
    for (const dayKey of [MONDAY, SATURDAY, SUNDAY]) {
      const window = resolveDayWindow(rules, dayKey);
      expect(window.source).toBe("default");
      expect(window.opensAt).toBe("06:00");
      expect(window.closesAt).toBe("20:00");
      expect(window.bufferMinutes).toBe(15);
    }
  });

  it("lets a weekday rule beat the null weekday default", () => {
    const rules = [
      rule({ opensAt: "06:00", closesAt: "20:00" }),
      rule({ weekday: 6, opensAt: "09:00", closesAt: "13:00" }),
    ];
    expect(resolveDayWindow(rules, SATURDAY).opensAt).toBe("09:00");
    expect(resolveDayWindow(rules, SATURDAY).closesAt).toBe("13:00");
    expect(resolveDayWindow(rules, SATURDAY).source).toBe("weekday");
    // other days keep the default
    expect(resolveDayWindow(rules, MONDAY).opensAt).toBe("06:00");
    expect(resolveDayWindow(rules, MONDAY).source).toBe("default");
  });

  it("wins wholesale: a weekday rule does not inherit default fields", () => {
    const rules = [
      rule({ opensAt: "06:00", closesAt: "20:00", bufferMinutes: 60, maxDurationMinutes: 480 }),
      rule({ weekday: 1, opensAt: "08:00", closesAt: "16:00" }),
    ];
    const monday = resolveDayWindow(rules, MONDAY);
    expect(monday.bufferMinutes).toBe(0);
    expect(monday.maxDurationMinutes).toBeNull();
    // the default still carries its own fields on other days
    expect(resolveDayWindow(rules, SATURDAY).bufferMinutes).toBe(60);
  });

  it("treats null opens and closes on a rule as the whole day", () => {
    const window = resolveDayWindow([rule({ bufferMinutes: 30 })], MONDAY);
    expect(window.opensMinutes).toBe(0);
    expect(window.closesMinutes).toBe(MINUTES_PER_DAY);
    expect(slotHoursForWindow(window)).toHaveLength(24);
  });

  it("treats a backwards or empty window as a closed day", () => {
    const closed = resolveDayWindow([rule({ weekday: 0, opensAt: "00:00", closesAt: "00:00" })], SUNDAY);
    expect(closed.closed).toBe(true);
    expect(slotHoursForWindow(closed)).toEqual([]);

    const backwards = resolveDayWindow(
      [rule({ weekday: 0, opensAt: "18:00", closesAt: "06:00" })],
      SUNDAY,
    );
    expect(backwards.closed).toBe(true);
  });

  it("breaks ties between equally specific rules on array order", () => {
    const rules = [
      rule({ weekday: 1, opensAt: "08:00", closesAt: "12:00" }),
      rule({ weekday: 1, opensAt: "13:00", closesAt: "17:00" }),
    ];
    expect(resolveDayWindow(rules, MONDAY).opensAt).toBe("08:00");
  });

  it("clamps a silly buffer and ignores a non positive duration", () => {
    const window = resolveDayWindow(
      [rule({ bufferMinutes: 99_999, minDurationMinutes: 0, maxDurationMinutes: -5 })],
      MONDAY,
    );
    expect(window.bufferMinutes).toBe(MAX_BUFFER_MINUTES);
    expect(window.minDurationMinutes).toBeNull();
    expect(window.maxDurationMinutes).toBeNull();
  });
});

describe("slot generation", () => {
  it("produces the default ten slots", () => {
    expect(slotHoursForWindow(resolveDayWindow([], MONDAY))).toEqual([
      7, 8, 9, 10, 11, 12, 13, 14, 15, 16,
    ]);
  });

  it("only offers whole hours that fit inside the window", () => {
    const window = resolveDayWindow([rule({ opensAt: "07:30", closesAt: "16:15" })], MONDAY);
    expect(slotBoundsForWindow(window)).toEqual({ firstHour: 8, lastEndHour: 16 });
    expect(slotHoursForWindow(window)).toEqual([8, 9, 10, 11, 12, 13, 14, 15]);
  });

  it("offers nothing when less than an hour fits", () => {
    const window = resolveDayWindow([rule({ opensAt: "08:10", closesAt: "08:50" })], MONDAY);
    expect(slotHoursForWindow(window)).toEqual([]);
    expect(window.closed).toBe(true);
  });
});

describe("resolveDurationLimits", () => {
  it("has no limits without rules", () => {
    expect(resolveDurationLimits(resolveDayWindow([], MONDAY), "hour")).toEqual({
      minQuantity: 1,
      maxQuantity: null,
    });
  });

  it("converts minutes to hours for hourly equipment", () => {
    const window = resolveDayWindow(
      [rule({ minDurationMinutes: 120, maxDurationMinutes: 300 })],
      MONDAY,
    );
    expect(resolveDurationLimits(window, "hour")).toEqual({ minQuantity: 2, maxQuantity: 5 });
  });

  it("rounds a partial minimum up and a partial maximum down", () => {
    const window = resolveDayWindow(
      [rule({ minDurationMinutes: 90, maxDurationMinutes: 290 })],
      MONDAY,
    );
    expect(resolveDurationLimits(window, "hour")).toEqual({ minQuantity: 2, maxQuantity: 4 });
  });

  it("converts minutes to whole days for day priced equipment", () => {
    const window = resolveDayWindow(
      [rule({ minDurationMinutes: 2880, maxDurationMinutes: 10_080 })],
      MONDAY,
    );
    expect(resolveDurationLimits(window, "day")).toEqual({ minQuantity: 2, maxQuantity: 7 });
  });

  it("ignores a maximum that contradicts the minimum instead of locking the machine out", () => {
    const window = resolveDayWindow(
      [rule({ minDurationMinutes: 2880, maxDurationMinutes: 600 })],
      MONDAY,
    );
    expect(resolveDurationLimits(window, "day")).toEqual({ minQuantity: 2, maxQuantity: null });
  });
});

describe("buffer inflation", () => {
  const busy = [
    { startAt: localHourStart(MONDAY, 8), endAt: localHourStart(MONDAY, 10) },
  ];

  it("leaves windows untouched with no buffer", () => {
    expect(inflateBusyRanges(busy, [])).toEqual(busy);
    expect(maxBufferMinutes([])).toBe(0);
  });

  it("grows a window in both directions", () => {
    const inflated = inflateBusyRanges(busy, [rule({ bufferMinutes: 60 })]);
    expect(inflated[0].startAt.toISOString()).toBe(localHourStart(MONDAY, 7).toISOString());
    expect(inflated[0].endAt.toISOString()).toBe(localHourStart(MONDAY, 11).toISOString());
  });

  it("takes the buffer from the rule in force on the reservation's start day", () => {
    const rules = [
      rule({ bufferMinutes: 30 }),
      rule({ weekday: 1, bufferMinutes: 120 }), // Monday
    ];
    expect(bufferForInstant(rules, localHourStart(MONDAY, 8))).toBe(120);
    expect(bufferForInstant(rules, localHourStart(SATURDAY, 8))).toBe(30);

    const inflated = inflateBusyRanges(busy, rules);
    expect(inflated[0].startAt.toISOString()).toBe(localHourStart(MONDAY, 6).toISOString());
    expect(inflated[0].endAt.toISOString()).toBe(localHourStart(MONDAY, 12).toISOString());
  });

  it("reports the widest configured buffer", () => {
    expect(maxBufferMinutes([rule({ bufferMinutes: 15 }), rule({ weekday: 3, bufferMinutes: 45 })])).toBe(
      45,
    );
  });

  it("inflates a whole day rental too", () => {
    const dayBusy = [{ startAt: localDayStart(MONDAY), endAt: localDayStart("2027-05-12") }];
    const inflated = inflateBusyRanges(dayBusy, [rule({ bufferMinutes: 60 })]);
    expect(inflated[0].startAt.getTime()).toBe(localDayStart(MONDAY).getTime() - 3_600_000);
    expect(inflated[0].endAt.getTime()).toBe(localDayStart("2027-05-12").getTime() + 3_600_000);
  });
});

describe("checkAgainstRules", () => {
  const hourly = { pricingUnit: "hour" as const };

  it("accepts an hourly booking inside the default window", () => {
    expect(
      checkAgainstRules({
        ...hourly,
        rules: [],
        startAt: localHourStart(MONDAY, 8),
        endAt: localHourStart(MONDAY, 12),
        quantity: 4,
      }),
    ).toBeNull();
  });

  it("refuses an hourly booking before opening", () => {
    const violation = checkAgainstRules({
      ...hourly,
      rules: [rule({ opensAt: "08:00", closesAt: "16:00" })],
      startAt: localHourStart(MONDAY, 7),
      endAt: localHourStart(MONDAY, 9),
      quantity: 2,
    });
    expect(violation?.code).toBe("outside_window");
    expect(violation?.message).toBe("Najam je moguć od 08:00 do 16:00.");
  });

  it("refuses an hourly booking that runs past closing", () => {
    const violation = checkAgainstRules({
      ...hourly,
      rules: [rule({ opensAt: "08:00", closesAt: "16:00" })],
      startAt: localHourStart(MONDAY, 15),
      endAt: localHourStart(MONDAY, 17),
      quantity: 2,
    });
    expect(violation?.code).toBe("outside_window");
  });

  it("refuses an hourly booking on a closed weekday", () => {
    const violation = checkAgainstRules({
      ...hourly,
      rules: [rule({ opensAt: "08:00", closesAt: "16:00" }), rule({ weekday: 0, opensAt: "00:00", closesAt: "00:00" })],
      startAt: localHourStart(SUNDAY, 9),
      endAt: localHourStart(SUNDAY, 11),
      quantity: 2,
    });
    expect(violation?.code).toBe("closed");
    expect(violation?.message).toBe("Tog dana oprema nije dostupna za najam.");
  });

  it("refuses an hourly booking that crosses local midnight", () => {
    const violation = checkAgainstRules({
      ...hourly,
      rules: [rule({ opensAt: null, closesAt: null })],
      startAt: localHourStart(MONDAY, 22),
      endAt: localHourStart("2027-05-11", 2),
      quantity: 4,
    });
    expect(violation?.code).toBe("crosses_midnight");
  });

  it("enforces the minimum and maximum duration in hours", () => {
    const rules = [rule({ minDurationMinutes: 120, maxDurationMinutes: 240 })];
    const tooShort = checkAgainstRules({
      ...hourly,
      rules,
      startAt: localHourStart(MONDAY, 8),
      endAt: localHourStart(MONDAY, 9),
      quantity: 1,
    });
    expect(tooShort?.code).toBe("min_duration");
    expect(tooShort?.message).toBe("Najkraći najam je 2 sata.");

    const tooLong = checkAgainstRules({
      ...hourly,
      rules,
      startAt: localHourStart(MONDAY, 8),
      endAt: localHourStart(MONDAY, 13),
      quantity: 5,
    });
    expect(tooLong?.code).toBe("max_duration");
    expect(tooLong?.message).toBe("Najdulji najam je 4 sata.");

    expect(
      checkAgainstRules({
        ...hourly,
        rules,
        startAt: localHourStart(MONDAY, 8),
        endAt: localHourStart(MONDAY, 11),
        quantity: 3,
      }),
    ).toBeNull();
  });

  it("ignores opening hours for day priced equipment but keeps duration limits", () => {
    const rules = [
      rule({ opensAt: "08:00", closesAt: "16:00", minDurationMinutes: 2880, maxDurationMinutes: 5760 }),
    ];
    // a whole day window starts at 00:00, well outside 08:00 to 16:00
    expect(
      checkAgainstRules({
        rules,
        pricingUnit: "day",
        startAt: localDayStart(MONDAY),
        endAt: localDayStart("2027-05-12"),
        quantity: 2,
      }),
    ).toBeNull();

    const tooShort = checkAgainstRules({
      rules,
      pricingUnit: "day",
      startAt: localDayStart(MONDAY),
      endAt: localDayStart("2027-05-11"),
      quantity: 1,
    });
    expect(tooShort?.code).toBe("min_duration");
    expect(tooShort?.message).toBe("Najkraći najam je 2 dana.");

    const tooLong = checkAgainstRules({
      rules,
      pricingUnit: "day",
      startAt: localDayStart(MONDAY),
      endAt: localDayStart("2027-05-15"),
      quantity: 5,
    });
    expect(tooLong?.code).toBe("max_duration");
    expect(tooLong?.message).toBe("Najdulji najam je 4 dana.");
  });

  it("accepts a booking that exactly fills the window", () => {
    expect(
      checkAgainstRules({
        rules: [rule({ opensAt: "08:00", closesAt: "16:00" })],
        pricingUnit: "hour",
        startAt: localHourStart(MONDAY, 8),
        endAt: localHourStart(MONDAY, 16),
        quantity: 8,
      }),
    ).toBeNull();
  });
});
