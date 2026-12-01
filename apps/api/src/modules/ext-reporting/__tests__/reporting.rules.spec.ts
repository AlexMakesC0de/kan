import { describe, expect, it } from "vitest";

import {
  defaultListStatus,
  resolveListStatus,
  resolvePriority,
} from "../reporting.rules.js";

describe("defaultListStatus", () => {
  it.each([
    ["Done", "done"],
    ["  closed ", "done"],
    ["RESOLVED", "done"],
    ["Completed", "done"],
    ["Shipped", "done"],
    ["In Progress", "in_progress"],
    ["in   progress", "in_progress"],
    ["Doing", "in_progress"],
    ["Code Review", "in_progress"],
    ["QA", "in_progress"],
    ["Blocked", "in_progress"],
    ["Rejected", "done"],
    ["Won't do", "done"],
    ["Cancelled", "done"],
    ["To Do", "todo"],
    ["Backlog", "todo"],
    ["Done-ish", "todo"],
  ])("maps %s to %s", (name, expected) => {
    expect(defaultListStatus(name)).toBe(expected);
  });
});

describe("resolveListStatus", () => {
  it("prefers the stored status", () => {
    expect(resolveListStatus("Done", "todo")).toEqual({
      status: "todo",
      isDefault: false,
    });
  });

  it("falls back to the name when nothing is stored", () => {
    expect(resolveListStatus("Closed", null)).toEqual({
      status: "done",
      isDefault: true,
    });
  });
});

describe("resolvePriority", () => {
  it("returns none without priority labels", () => {
    expect(resolvePriority(["Bug", "Feature"])).toBe("none");
    expect(resolvePriority([])).toBe("none");
  });

  it("matches labels case-insensitively", () => {
    expect(resolvePriority([" high "])).toBe("high");
  });

  it("picks the highest when several apply", () => {
    expect(resolvePriority(["Low", "Highest", "Medium"])).toBe("highest");
    expect(resolvePriority(["Lowest", "Low"])).toBe("low");
  });

  it("ignores a label literally named none", () => {
    expect(resolvePriority(["None", "Medium"])).toBe("medium");
  });
});
