import { describe, expect, it } from "vitest";

import { isGoalOverdue } from "./goals";

describe("isGoalOverdue", () => {
  // Local time, so the test holds in any time zone.
  const now = new Date(2026, 11, 2, 0, 30);

  it("is overdue only after the end day has passed locally", () => {
    expect(isGoalOverdue("2026-12-01", "on_track", now)).toBe(true);
    expect(isGoalOverdue("2026-12-02", "on_track", now)).toBe(false);
    expect(isGoalOverdue("2026-12-03", "behind", now)).toBe(false);
  });

  it("is never overdue when done, cancelled or without an end date", () => {
    expect(isGoalOverdue("2026-01-01", "done", now)).toBe(false);
    expect(isGoalOverdue("2026-01-01", "cancelled", now)).toBe(false);
    expect(isGoalOverdue(null, "behind", now)).toBe(false);
  });
});
