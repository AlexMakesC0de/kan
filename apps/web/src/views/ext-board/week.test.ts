import { format } from "date-fns";
import { describe, expect, it } from "vitest";

import { parseCalendarRange, weekDates, weekToShow } from "./week";

const keys = (dates: Date[]) => dates.map((d) => format(d, "yyyy-MM-dd"));

describe("parseCalendarRange", () => {
  it("defaults to month", () => {
    expect(parseCalendarRange(undefined)).toBe("month");
    expect(parseCalendarRange("day")).toBe("month");
    expect(parseCalendarRange(["week"])).toBe("month");
    expect(parseCalendarRange("week")).toBe("week");
  });
});

describe("weekDates", () => {
  const wed = new Date(2026, 11, 2);

  it("starts on the workspace week start", () => {
    expect(keys(weekDates(wed, 1))[0]).toBe("2026-11-30");
    expect(keys(weekDates(wed, 0))[0]).toBe("2026-11-29");
    expect(keys(weekDates(wed, 6))[0]).toBe("2026-11-28");
  });

  it("returns seven consecutive days across a month boundary", () => {
    expect(keys(weekDates(wed, 1))).toEqual([
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
  });

  it("crosses a year boundary", () => {
    expect(keys(weekDates(new Date(2027, 0, 1), 1))).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
  });

  it("starts each day at midnight", () => {
    const dates = weekDates(new Date(2026, 11, 2, 15, 30), 1);
    expect(dates.every((d) => d.getHours() === 0 && d.getMinutes() === 0)).toBe(
      true,
    );
  });
});

describe("weekToShow", () => {
  const today = new Date(2026, 11, 2);

  it("uses this week when the month shown is the current month", () => {
    expect(
      format(weekToShow(new Date(2026, 11, 1), today, 1), "yyyy-MM-dd"),
    ).toBe("2026-11-30");
  });

  it("uses the month's first week otherwise", () => {
    expect(
      format(weekToShow(new Date(2027, 1, 1), today, 1), "yyyy-MM-dd"),
    ).toBe("2027-02-01");
    expect(
      format(weekToShow(new Date(2027, 3, 1), today, 1), "yyyy-MM-dd"),
    ).toBe("2027-03-29");
  });
});
