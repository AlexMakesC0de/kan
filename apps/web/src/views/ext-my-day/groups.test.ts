import { describe, expect, it } from "vitest";

import { groupAssigned, localDay, suggestions } from "./groups";

// Local times, so the tests hold in any time zone the suite runs in.
const at = (y: number, m: number, d: number, h = 12, min = 0) =>
  new Date(y, m - 1, d, h, min).toISOString();

const card = (publicId: string, dueDate: string | null) => ({
  publicId,
  dueDate,
});

describe("localDay", () => {
  it("uses the local calendar date", () => {
    expect(localDay(new Date(2026, 11, 1, 23, 59))).toBe("2026-12-01");
    expect(localDay(new Date(2026, 11, 2, 0, 0))).toBe("2026-12-02");
  });
});

describe("groupAssigned", () => {
  // Wednesday 2 Dec 2026, weeks start on Monday.
  const now = new Date(2026, 11, 2, 9, 0);

  it("splits by local day and the workspace week", () => {
    const groups = groupAssigned(
      [
        card("overdue", at(2026, 12, 1, 23, 59)),
        card("today-early", at(2026, 12, 2, 0, 0)),
        card("today-late", at(2026, 12, 2, 23, 59)),
        card("week", at(2026, 12, 6, 18)),
        card("later", at(2026, 12, 7, 0, 0)),
        card("none", null),
      ],
      now,
      1,
    );
    const ids = (key: keyof typeof groups) =>
      groups[key].map((c) => c.publicId);
    expect(ids("overdue")).toEqual(["overdue"]);
    expect(ids("today")).toEqual(["today-early", "today-late"]);
    expect(ids("thisWeek")).toEqual(["week"]);
    expect(ids("later")).toEqual(["later"]);
    expect(ids("noDate")).toEqual(["none"]);
  });

  it("follows a Sunday week start", () => {
    const groups = groupAssigned([card("sun", at(2026, 12, 6, 9))], now, 0);
    expect(groups.later.map((c) => c.publicId)).toEqual(["sun"]);
  });

  it("puts nothing in This week on the last day of the week", () => {
    const sunday = new Date(2026, 11, 6, 9);
    const groups = groupAssigned([card("mon", at(2026, 12, 7, 9))], sunday, 1);
    expect(groups.thisWeek).toEqual([]);
    expect(groups.later.map((c) => c.publicId)).toEqual(["mon"]);
  });
});

describe("suggestions", () => {
  const now = new Date(2026, 11, 2, 9, 0);

  it("offers cards due by the end of today that are not pinned", () => {
    const result = suggestions(
      [
        card("overdue", at(2026, 11, 28)),
        card("today", at(2026, 12, 2, 23, 59)),
        card("pinned", at(2026, 12, 2, 10)),
        card("tomorrow", at(2026, 12, 3, 0, 0)),
        card("none", null),
      ],
      new Set(["pinned"]),
      now,
    );
    expect(result.map((c) => c.publicId)).toEqual(["overdue", "today"]);
  });
});
