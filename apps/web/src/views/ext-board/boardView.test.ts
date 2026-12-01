import { describe, expect, it } from "vitest";

import { filterListsBySearch, parseBoardView } from "./boardView";

const open = { isTemplate: false, isArchived: false };

describe("parseBoardView", () => {
  it("defaults to the board view", () => {
    expect(parseBoardView(undefined, open)).toBe("board");
    expect(parseBoardView("nonsense", open)).toBe("board");
    expect(parseBoardView(["calendar"], open)).toBe("board");
  });

  it("accepts calendar and charts", () => {
    expect(parseBoardView("calendar", open)).toBe("calendar");
    expect(parseBoardView("charts", open)).toBe("charts");
  });

  it("accepts grid", () => {
    expect(parseBoardView("grid", open)).toBe("grid");
    expect(parseBoardView("grid", { ...open, isTemplate: true })).toBe("board");
  });

  it("accepts people and timeline but not views that have not shipped", () => {
    for (const view of ["people", "timeline"]) {
      expect(parseBoardView(view, open)).toBe(view);
      expect(parseBoardView(view, { ...open, isArchived: true })).toBe(view);
      expect(parseBoardView(view, { ...open, isTemplate: true })).toBe("board");
    }
    expect(parseBoardView("goals", open)).toBe("board");
  });

  it("forces the board view on templates", () => {
    expect(parseBoardView("calendar", { ...open, isTemplate: true })).toBe(
      "board",
    );
  });

  it("hides charts on archived boards", () => {
    expect(parseBoardView("charts", { ...open, isArchived: true })).toBe(
      "board",
    );
    expect(parseBoardView("calendar", { ...open, isArchived: true })).toBe(
      "calendar",
    );
  });
});

describe("filterListsBySearch", () => {
  const lists = [
    {
      publicId: "l1",
      cards: [
        { title: "Alpha", cardNumber: 1, labels: [] },
        { title: "Beta", cardNumber: 2, labels: [{ name: "Urgent" }] },
      ],
    },
    { publicId: "l2", cards: [{ title: "Gamma", cardNumber: 3, labels: [] }] },
  ];

  it("returns the same reference for a blank query", () => {
    expect(filterListsBySearch(lists, " ", "RT")).toBe(lists);
  });

  it("keeps every list and only matching cards", () => {
    const result = filterListsBySearch(lists, "urgent", "RT");
    expect(result.map((l) => l.publicId)).toEqual(["l1", "l2"]);
    expect(result[0]?.cards.map((c) => c.title)).toEqual(["Beta"]);
    expect(result[1]?.cards).toEqual([]);
  });
});
