import "dotenv/config";
import { describe, expect, it } from "vitest";
import {
  addMonths,
  blockedDayKeys,
  buildMonthGrid,
  busyHoursForDay,
  hourSlots,
  isDayFullyBusy,
  mondayIndex,
  monthKeyOf,
  overlapsBusy,
  parseBusy,
} from "./blocking";
import { dayNumberFromKey, localDayStart, localHourStart } from "./price";

describe("parseBusy", () => {
  it("parses ISO windows and drops nonsense", () => {
    const parsed = parseBusy([
      { start: "2027-05-10T00:00:00.000Z", end: "2027-05-11T00:00:00.000Z" },
      { start: "not a date", end: "2027-05-11T00:00:00.000Z" },
      { start: "2027-05-12T00:00:00.000Z", end: "2027-05-11T00:00:00.000Z" },
    ]);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].end - parsed[0].start).toBe(86_400_000);
  });
});

describe("blockedDayKeys", () => {
  it("blocks every local day a window touches, end exclusive", () => {
    const busy = parseBusy([
      {
        start: localDayStart("2027-05-10").toISOString(),
        end: localDayStart("2027-05-13").toISOString(),
      },
    ]);
    const blocked = blockedDayKeys(busy);
    expect([...blocked].sort()).toEqual(["2027-05-10", "2027-05-11", "2027-05-12"]);
    // the checkout day itself is free again
    expect(blocked.has("2027-05-13")).toBe(false);
  });

  it("blocks the single local day of an hour long window", () => {
    const busy = parseBusy([
      {
        start: localHourStart("2027-05-10", 8).toISOString(),
        end: localHourStart("2027-05-10", 9).toISOString(),
      },
    ]);
    expect([...blockedDayKeys(busy)]).toEqual(["2027-05-10"]);
  });

  it("handles the short DST day", () => {
    const busy = parseBusy([
      {
        start: localDayStart("2026-03-29").toISOString(),
        end: localDayStart("2026-03-30").toISOString(),
      },
    ]);
    expect([...blockedDayKeys(busy)]).toEqual(["2026-03-29"]);
  });
});

describe("overlapsBusy", () => {
  it("treats touching windows as free", () => {
    const busy = parseBusy([
      {
        start: localDayStart("2027-05-10").toISOString(),
        end: localDayStart("2027-05-12").toISOString(),
      },
    ]);
    const start = localDayStart("2027-05-12").getTime();
    const end = localDayStart("2027-05-13").getTime();
    expect(overlapsBusy(start, end, busy)).toBe(false);
    expect(overlapsBusy(start - 1, end, busy)).toBe(true);
  });
});

describe("hour slots", () => {
  it("runs from 07:00 to 17:00 as ten one hour slots", () => {
    expect(hourSlots()).toEqual([7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
  });

  it("marks only the overlapping slots as busy", () => {
    const busy = parseBusy([
      {
        start: localHourStart("2027-05-10", 9).toISOString(),
        end: localHourStart("2027-05-10", 12).toISOString(),
      },
    ]);
    expect([...busyHoursForDay("2027-05-10", busy)].sort((a, b) => a - b)).toEqual([9, 10, 11]);
    expect(busyHoursForDay("2027-05-11", busy).size).toBe(0);
    expect(isDayFullyBusy("2027-05-10", busy)).toBe(false);
  });

  it("detects a fully booked working day", () => {
    const busy = parseBusy([
      {
        start: localHourStart("2027-05-10", 7).toISOString(),
        end: localHourStart("2027-05-10", 17).toISOString(),
      },
    ]);
    expect(isDayFullyBusy("2027-05-10", busy)).toBe(true);
  });

  it("a whole day window also fills the working day", () => {
    const busy = parseBusy([
      {
        start: localDayStart("2027-05-10").toISOString(),
        end: localDayStart("2027-05-11").toISOString(),
      },
    ]);
    expect(isDayFullyBusy("2027-05-10", busy)).toBe(true);
  });
});

describe("month grid", () => {
  it("starts weeks on Monday", () => {
    // 2026-03-01 is a Sunday, so the grid starts on 2026-02-23
    const grid = buildMonthGrid("2026-03");
    expect(grid.weeks[0][0]).toBe("2026-02-23");
    expect(grid.weeks[0][6]).toBe("2026-03-01");
    expect(grid.daysInMonth).toBe(31);
    expect(grid.weeks.flat()).toContain("2026-03-29");
  });

  it("handles a month that starts on Monday without a leading week", () => {
    // 2026-06-01 is a Monday
    const grid = buildMonthGrid("2026-06");
    expect(grid.weeks[0][0]).toBe("2026-06-01");
    expect(grid.daysInMonth).toBe(30);
  });

  it("knows February in a leap year", () => {
    expect(buildMonthGrid("2028-02").daysInMonth).toBe(29);
    expect(buildMonthGrid("2027-02").daysInMonth).toBe(28);
  });

  it("mondayIndex agrees with known weekdays", () => {
    expect(mondayIndex(dayNumberFromKey("1970-01-01"))).toBe(3); // Thursday
    expect(mondayIndex(dayNumberFromKey("2026-06-01"))).toBe(0); // Monday
    expect(mondayIndex(dayNumberFromKey("2026-03-01"))).toBe(6); // Sunday
  });

  it("walks months across year boundaries", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addMonths("2026-06", 7)).toBe("2027-01");
    expect(addMonths("2026-06", -7)).toBe("2025-11");
    expect(monthKeyOf("2026-03-29")).toBe("2026-03");
  });
});
