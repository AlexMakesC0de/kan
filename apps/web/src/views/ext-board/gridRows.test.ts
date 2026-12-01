import { describe, expect, it } from "vitest";

import { buildGridRows, sortGridRows } from "./gridRows";

const card = (
  publicId: string,
  title: string,
  dueDate: string | null,
  labels: string[] = [],
) => ({
  publicId,
  title,
  cardNumber: null,
  dueDate,
  labels: labels.map((name) => ({ name })),
});

const lists = [
  {
    publicId: "backlog00000",
    name: "Backlog",
    cards: [
      card("a", "Bravo", "2026-12-10T00:00:00.000Z", ["Low"]),
      card("b", "alpha", null, ["Highest"]),
    ],
  },
  {
    publicId: "doing0000000",
    name: "Doing",
    cards: [card("c", "Charlie", "2026-11-20T00:00:00.000Z", ["Medium"])],
  },
  {
    publicId: "done00000000",
    name: "Done",
    cards: [card("d", "Delta", "2026-11-01T00:00:00.000Z")],
  },
];

const now = new Date("2026-12-01T12:00:00");

describe("buildGridRows", () => {
  const rows = buildGridRows(lists, {}, now);

  it("keeps board order", () => {
    expect(rows.map((r) => r.card.publicId)).toEqual(["a", "b", "c", "d"]);
  });

  it("resolves status from the list name when no status is stored", () => {
    expect(rows.map((r) => r.status)).toEqual([
      "todo",
      "todo",
      "in_progress",
      "done",
    ]);
  });

  it("prefers a stored status", () => {
    const stored = buildGridRows(lists, { backlog00000: "in_progress" }, now);
    expect(stored[0]?.status).toBe("in_progress");
  });

  it("resolves priority from labels", () => {
    expect(rows.map((r) => r.priority)).toEqual([
      "low",
      "highest",
      "medium",
      "none",
    ]);
  });

  it("marks open cards due before today as overdue, never done ones", () => {
    expect(rows.map((r) => r.overdue)).toEqual([false, false, true, false]);
  });
});

describe("sortGridRows", () => {
  const rows = buildGridRows(lists, {}, now);
  const ids = (sorted: typeof rows) => sorted.map((r) => r.card.publicId);

  it("returns board order without a sort key", () => {
    expect(ids(sortGridRows(rows, null, "asc"))).toEqual(["a", "b", "c", "d"]);
  });

  it("sorts titles case-insensitively", () => {
    expect(ids(sortGridRows(rows, "title", "asc"))).toEqual([
      "b",
      "a",
      "c",
      "d",
    ]);
    expect(ids(sortGridRows(rows, "title", "desc"))).toEqual([
      "d",
      "c",
      "a",
      "b",
    ]);
  });

  it("sorts priority from highest down", () => {
    expect(ids(sortGridRows(rows, "priority", "asc"))).toEqual([
      "b",
      "c",
      "a",
      "d",
    ]);
  });

  it("sorts status in workflow order", () => {
    expect(ids(sortGridRows(rows, "status", "desc"))).toEqual([
      "d",
      "c",
      "a",
      "b",
    ]);
  });

  it("sorts by list order, keeping card order within a list", () => {
    expect(ids(sortGridRows(rows, "list", "desc"))).toEqual([
      "d",
      "c",
      "a",
      "b",
    ]);
  });

  it("puts cards without a due date last in both directions", () => {
    expect(ids(sortGridRows(rows, "due", "asc"))).toEqual(["d", "c", "a", "b"]);
    expect(ids(sortGridRows(rows, "due", "desc"))).toEqual([
      "a",
      "c",
      "d",
      "b",
    ]);
  });

  it("does not mutate its input", () => {
    sortGridRows(rows, "title", "asc");
    expect(ids(rows)).toEqual(["a", "b", "c", "d"]);
  });
});
