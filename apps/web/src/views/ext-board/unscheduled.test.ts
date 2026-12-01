import { describe, expect, it } from "vitest";

import {
  calendarDropDueDate,
  UNSCHEDULED_DROP_ID,
  unscheduledCards,
} from "./unscheduled";

const card = (publicId: string, dueDate: string | null = null) => ({
  publicId,
  dueDate,
});

describe("unscheduledCards", () => {
  const lists = [
    {
      publicId: "todo",
      name: "To Do",
      cards: [card("a"), card("b", "2026-12-03T00:00:00.000Z"), card("c")],
    },
    { publicId: "done", name: "Done", cards: [card("d")] },
    { publicId: "doing", name: "Doing", cards: [card("e")] },
  ];

  it("keeps undated cards outside Done lists, in board order", () => {
    expect(unscheduledCards(lists, {}, null).map((c) => c.publicId)).toEqual([
      "a",
      "c",
      "e",
    ]);
  });

  it("uses the stored list status over the name", () => {
    const result = unscheduledCards(
      lists,
      { done: "in_progress", doing: "done" },
      null,
    );
    expect(result.map((c) => c.publicId)).toEqual(["a", "c", "d"]);
  });

  it("follows a pending move in either direction", () => {
    const dated = unscheduledCards(
      lists,
      {},
      { cardPublicId: "a", dueDate: new Date(2026, 11, 5) },
    );
    expect(dated.map((c) => c.publicId)).toEqual(["c", "e"]);

    const cleared = unscheduledCards(
      lists,
      {},
      { cardPublicId: "b", dueDate: null },
    );
    expect(cleared.map((c) => c.publicId)).toEqual(["a", "b", "c", "e"]);
  });
});

describe("calendarDropDueDate", () => {
  const days = [
    { key: "2026-12-01", date: new Date(2026, 11, 1) },
    { key: "2026-12-02", date: new Date(2026, 11, 2) },
  ];

  it("sets the date when a panel card lands on a day", () => {
    expect(calendarDropDueDate(null, "2026-12-02", days)).toEqual({
      dueDate: days[1]?.date,
    });
  });

  it("moves a dated card to another day", () => {
    expect(calendarDropDueDate("2026-12-01", "2026-12-02", days)).toEqual({
      dueDate: days[1]?.date,
    });
  });

  it("clears the date when a dated card lands on the panel", () => {
    expect(
      calendarDropDueDate("2026-12-01", UNSCHEDULED_DROP_ID, days),
    ).toEqual({ dueDate: null });
  });

  it("does nothing on the same day, panel to panel, or an unknown target", () => {
    expect(calendarDropDueDate("2026-12-01", "2026-12-01", days)).toBeNull();
    expect(calendarDropDueDate(null, UNSCHEDULED_DROP_ID, days)).toBeNull();
    expect(calendarDropDueDate(null, "2027-01-01", days)).toBeNull();
  });
});
