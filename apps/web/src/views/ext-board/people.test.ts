import { describe, expect, it } from "vitest";

import type { PeopleMember } from "./people";
import { buildPeopleColumns, reassignSteps, UNASSIGNED_COLUMN } from "./people";

const person = (
  publicId: string,
  name: string,
  status = "active",
): PeopleMember => ({
  publicId,
  email: `${publicId}@example.com`,
  user: { name, email: `${publicId}@example.com`, image: null },
  status,
});

const ana = person("ana", "Ana");
const bo = person("bo", "Bo");
const cy = person("cy", "Cy", "paused");
const dee = person("dee", "Dee");

// Local times, so the tests hold in any time zone.
const at = (d: number, h = 12) => new Date(2026, 11, d, h).toISOString();
const now = new Date(2026, 11, 2, 9);

const card = (
  publicId: string,
  members: PeopleMember[],
  dueDate: string | null = null,
) => ({ publicId, members, dueDate });

const lists = [
  {
    publicId: "todo",
    name: "To Do",
    cards: [
      card("c1", [ana, bo], at(1)),
      card("c2", []),
      card("c3", [bo], at(2, 0)),
    ],
  },
  { publicId: "done", name: "Done", cards: [card("c4", [ana], at(1))] },
  { publicId: "gone", name: "Doing", cards: [card("c5", [person("x", "Xe")])] },
];

const ids = (columns: { key: string }[]) => columns.map((c) => c.key);

describe("buildPeopleColumns", () => {
  it("puts Unassigned first, then assignees by name", () => {
    const columns = buildPeopleColumns(
      lists,
      {},
      [bo, ana, cy, dee],
      false,
      now,
    );
    expect(ids(columns)).toEqual([UNASSIGNED_COLUMN, "ana", "bo", "x"]);
  });

  it("shows a multi-assignee card in each column, grouped by list", () => {
    const columns = buildPeopleColumns(lists, {}, [ana, bo], false, now);
    const anaCol = columns.find((c) => c.key === "ana");
    expect(anaCol?.groups.map((g) => g.listPublicId)).toEqual(["todo", "done"]);
    const boCol = columns.find((c) => c.key === "bo");
    expect(boCol?.groups[0]?.cards.map((c) => c.card.publicId)).toEqual([
      "c1",
      "c3",
    ]);
  });

  it("counts incomplete and late cards from local midnight", () => {
    const columns = buildPeopleColumns(lists, {}, [ana, bo], false, now);
    const anaCol = columns.find((c) => c.key === "ana");
    // c1 is late; c4 sits in Done so it is neither incomplete nor late.
    expect(anaCol).toMatchObject({ incomplete: 1, late: 1 });
    const boCol = columns.find((c) => c.key === "bo");
    // c3 is due at 00:00 today, which is not late.
    expect(boCol).toMatchObject({ incomplete: 2, late: 1 });
  });

  it("uses stored list statuses over the list name", () => {
    const columns = buildPeopleColumns(
      lists,
      { done: "in_progress" },
      [ana],
      false,
      now,
    );
    expect(columns.find((c) => c.key === "ana")).toMatchObject({
      incomplete: 2,
    });
  });

  it("adds assignable people with Show everyone, skipping paused ones", () => {
    const columns = buildPeopleColumns(
      lists,
      {},
      [ana, bo, cy, dee],
      true,
      now,
    );
    expect(ids(columns)).toEqual([UNASSIGNED_COLUMN, "ana", "bo", "dee", "x"]);
    expect(columns.find((c) => c.key === "dee")?.groups).toEqual([]);
  });

  it("keeps off-board and paused assignees visible but not droppable", () => {
    const columns = buildPeopleColumns(
      [{ publicId: "l", name: "To Do", cards: [card("p", [cy])] }],
      {},
      [ana, cy],
      false,
      now,
    );
    expect(columns.find((c) => c.key === "cy")?.droppable).toBe(false);
    expect(
      buildPeopleColumns(lists, {}, [ana], false, now).find(
        (c) => c.key === "x",
      )?.droppable,
    ).toBe(false);
    expect(columns[0]?.droppable).toBe(true);
  });
});

describe("reassignSteps", () => {
  it("adds the target before removing the source", () => {
    expect(reassignSteps(["ana"], "ana", "bo")).toEqual([
      { memberPublicId: "bo", expectNewMember: true },
      { memberPublicId: "ana", expectNewMember: false },
    ]);
  });

  it("only removes when the target is already on the card", () => {
    expect(reassignSteps(["ana", "bo"], "ana", "bo")).toEqual([
      { memberPublicId: "ana", expectNewMember: false },
    ]);
  });

  it("handles Unassigned on either side", () => {
    expect(reassignSteps([], UNASSIGNED_COLUMN, "bo")).toEqual([
      { memberPublicId: "bo", expectNewMember: true },
    ]);
    expect(reassignSteps(["ana"], "ana", UNASSIGNED_COLUMN)).toEqual([
      { memberPublicId: "ana", expectNewMember: false },
    ]);
  });

  it("does nothing within one column", () => {
    expect(reassignSteps(["ana"], "ana", "ana")).toEqual([]);
  });
});
