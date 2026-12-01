import { addDays, addMonths } from "date-fns";
import { describe, expect, it } from "vitest";

import {
  cardBar,
  DAY_WIDTH,
  dragDates,
  parseZoom,
  placeBar,
  planWrites,
  timelineRange,
} from "./timeline";

// Local times, so the tests hold in any time zone.
const d = (m: number, day: number, h = 0, min = 0) =>
  new Date(2026, m - 1, day, h, min);

describe("cardBar", () => {
  it("spans start day to due day", () => {
    expect(cardBar({ start: d(12, 2), due: d(12, 5, 17, 30) })).toEqual({
      first: d(12, 2),
      last: d(12, 5),
      inverted: false,
    });
  });

  it("is one day for due only or start only", () => {
    expect(cardBar({ start: null, due: d(12, 5, 9) })).toMatchObject({
      first: d(12, 5),
      last: d(12, 5),
    });
    expect(cardBar({ start: d(12, 3), due: null })).toMatchObject({
      first: d(12, 3),
      last: d(12, 3),
    });
  });

  it("draws one day on the due day when the start is after it", () => {
    expect(cardBar({ start: d(12, 9), due: d(12, 5, 12) })).toEqual({
      first: d(12, 5),
      last: d(12, 5),
      inverted: true,
    });
  });

  it("has no bar without dates", () => {
    expect(cardBar({ start: null, due: null })).toBeNull();
  });
});

describe("zoom", () => {
  it("defaults to month and maps day widths", () => {
    expect(parseZoom(undefined)).toBe("month");
    expect(parseZoom("week")).toBe("week");
    expect(parseZoom("year")).toBe("month");
    expect(DAY_WIDTH).toEqual({ week: 40, month: 16 });
  });
});

describe("timelineRange", () => {
  const today = d(12, 1, 15);

  it("covers at least four weeks either side of today, plus padding", () => {
    const range = timelineRange([], today);
    expect(range.start).toEqual(d(10, 27));
    expect(range.days).toBe(28 * 2 + 7 * 2 + 1);
  });

  it("grows to fit bars but clamps at 12 months either side", () => {
    const far = {
      first: new Date(2025, 0, 1),
      last: addMonths(d(12, 1), 30),
      inverted: false,
    };
    const range = timelineRange([far], today);
    // Clamped to Dec 1 2025 and Dec 1 2027, then a week of padding each side.
    expect(range.start).toEqual(new Date(2025, 10, 24));
    expect(addDays(range.start, range.days - 1)).toEqual(new Date(2027, 11, 8));
  });

  it("starts at the earliest bar when it is inside the limit", () => {
    const bar = { first: d(9, 10), last: d(9, 12), inverted: false };
    expect(timelineRange([bar], today).start).toEqual(d(9, 3));
  });
});

describe("placeBar", () => {
  const range = { start: d(12, 1), days: 31 };

  it("places a bar by day offset and length", () => {
    expect(
      placeBar({ first: d(12, 3), last: d(12, 5), inverted: false }, range),
    ).toEqual({ offset: 2, length: 3, clippedStart: false, clippedEnd: false });
  });

  it("clips at both edges", () => {
    expect(
      placeBar({ first: d(11, 20), last: d(12, 2), inverted: false }, range),
    ).toEqual({ offset: 0, length: 2, clippedStart: true, clippedEnd: false });
    expect(
      placeBar(
        { first: d(12, 30), last: new Date(2027, 0, 9), inverted: false },
        range,
      ),
    ).toEqual({ offset: 29, length: 2, clippedStart: false, clippedEnd: true });
  });

  it("keeps a bar wholly outside as one day at the edge", () => {
    expect(
      placeBar({ first: d(10, 1), last: d(10, 3), inverted: false }, range),
    ).toEqual({ offset: 0, length: 1, clippedStart: true, clippedEnd: false });
  });

  it("measures calendar days across a DST change", () => {
    // Clocks change in late March or early April in most zones that use DST.
    const spring = { start: new Date(2026, 2, 20), days: 30 };
    expect(
      placeBar(
        {
          first: new Date(2026, 3, 10),
          last: new Date(2026, 3, 12),
          inverted: false,
        },
        spring,
      ),
    ).toMatchObject({ offset: 21, length: 3 });
  });
});

describe("dragDates", () => {
  const dates = { start: d(12, 2), due: d(12, 5, 17, 30) };

  it("moves both dates by whole days, keeping the due time", () => {
    expect(dragDates(dates, "move", 3)).toEqual({
      start: d(12, 5),
      due: d(12, 8, 17, 30),
    });
    expect(dragDates(dates, "move", -2)).toEqual({
      start: d(11, 30),
      due: d(12, 3, 17, 30),
    });
  });

  it("keeps day and time across a DST change", () => {
    const march = {
      start: new Date(2026, 2, 26),
      due: new Date(2026, 2, 27, 9),
    };
    expect(dragDates(march, "move", 7)).toEqual({
      start: new Date(2026, 3, 2),
      due: new Date(2026, 3, 3, 9),
    });
    const october = { start: null, due: new Date(2026, 9, 22, 9) };
    expect(dragDates(october, "move", 7).due).toEqual(new Date(2026, 9, 29, 9));
  });

  it("sets the start with the left edge, never past the due day", () => {
    expect(dragDates(dates, "start", -1).start).toEqual(d(12, 1));
    expect(dragDates(dates, "start", 10).start).toEqual(d(12, 5));
  });

  it("creates a start from the left edge of a due-only bar", () => {
    expect(dragDates({ start: null, due: d(12, 5, 9) }, "start", -2)).toEqual({
      start: d(12, 3),
      due: d(12, 5, 9),
    });
  });

  it("sets the due day with the right edge, keeping its time and never before the start", () => {
    expect(dragDates(dates, "end", 2).due).toEqual(d(12, 7, 17, 30));
    expect(dragDates(dates, "end", -10).due).toEqual(d(12, 2, 17, 30));
  });

  it("creates a due date at midnight from the right edge of a start-only bar", () => {
    expect(dragDates({ start: d(12, 3), due: null }, "end", 2)).toEqual({
      start: d(12, 3),
      due: d(12, 5),
    });
  });

  it("does nothing for no movement or no dates", () => {
    expect(dragDates(dates, "move", 0)).toBe(dates);
    const empty = { start: null, due: null };
    expect(dragDates(empty, "move", 3)).toBe(empty);
  });
});

describe("planWrites", () => {
  const before = { start: d(12, 2), due: d(12, 5, 17) };

  it("writes due first when moving later", () => {
    const after = { start: d(12, 9), due: d(12, 12, 17) };
    expect(planWrites(before, after).map((w) => w.field)).toEqual([
      "due",
      "start",
    ]);
  });

  it("writes start first when moving earlier", () => {
    const after = { start: d(11, 28), due: d(12, 1, 17) };
    expect(planWrites(before, after)).toEqual([
      { field: "start", value: d(11, 28), previous: d(12, 2) },
      { field: "due", value: d(12, 1, 17), previous: d(12, 5, 17) },
    ]);
  });

  it("writes only what changed", () => {
    expect(
      planWrites(before, { ...before, start: d(12, 1) }).map((w) => w.field),
    ).toEqual(["start"]);
    expect(planWrites(before, before)).toEqual([]);
  });
});
