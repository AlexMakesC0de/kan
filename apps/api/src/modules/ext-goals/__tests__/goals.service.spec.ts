import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as goalsRepo from "@kan/db/ext/goals.repo";
import * as reportingRepo from "@kan/db/ext/reporting.repo";
import * as scheduleRepo from "@kan/db/ext/schedule.repo";
import * as permissions from "@kan/server/utils/permissions";

import { GoalsService } from "../goals.service.js";

const board = (over: Record<string, unknown> = {}) => ({
  id: 1,
  type: "regular",
  deletedAt: null,
  workspaceId: 7,
  ...over,
});

const goalRow = (over: Record<string, unknown> = {}) => ({
  id: 10,
  publicId: "goal_0000010",
  name: "Launch",
  description: null,
  status: "on_track" as const,
  endDate: "2026-12-31",
  ...over,
});

const linked = (over: Record<string, unknown> = {}) => ({
  goalId: 10,
  id: 5,
  publicId: "card_0000005",
  cardNumber: 5,
  title: "Card",
  dueDate: null,
  listPublicId: "list_0000001",
  listName: "To Do",
  storedStatus: null,
  ...over,
});

const forbidden = () => Promise.reject(new ForbiddenException("nope"));
const boardInput = { boardPublicId: "board_000001", userId: "u1" };
const goalInput = { goalPublicId: "goal_0000010", userId: "u1" };

let service: GoalsService;

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(permissions, "assertPermission").mockResolvedValue(undefined);
  vi.spyOn(permissions, "assertBoardAccess").mockResolvedValue(undefined);
  vi.spyOn(scheduleRepo, "getBoardForSchedule").mockResolvedValue(
    board() as never,
  );
  vi.spyOn(goalsRepo, "getGoals").mockResolvedValue([goalRow()]);
  vi.spyOn(goalsRepo, "getLinkedCards").mockResolvedValue([]);
  vi.spyOn(goalsRepo, "getGoalWithBoard").mockResolvedValue({
    ...goalRow(),
    deletedAt: null,
    board: board(),
  } as never);
  vi.spyOn(goalsRepo, "getActiveCardOnBoard").mockResolvedValue({ id: 5 });
  vi.spyOn(goalsRepo, "linkCard").mockResolvedValue(undefined);
  vi.spyOn(goalsRepo, "unlinkCard").mockResolvedValue(undefined);
  vi.spyOn(goalsRepo, "softDeleteGoal").mockResolvedValue(undefined);
  vi.spyOn(reportingRepo, "getCardLabelNames").mockResolvedValue([]);
  vi.spyOn(reportingRepo, "getCardAssignees").mockResolvedValue([]);
  service = new GoalsService();
});

describe("list", () => {
  it("counts progress with the shared status rule and stored statuses", async () => {
    vi.spyOn(goalsRepo, "getLinkedCards").mockResolvedValue([
      linked({ id: 1, publicId: "c1", listName: "Done" }),
      linked({ id: 2, publicId: "c2", storedStatus: "done" }),
      linked({ id: 3, publicId: "c3" }),
      linked({ goalId: 99, id: 4, publicId: "other" }),
    ]);
    const { goals } = await service.list(boardInput);
    expect(goals[0]?.progress).toEqual({ done: 2, total: 3 });
    expect(goals[0]?.cards.map((c) => c.status)).toEqual([
      "done",
      "done",
      "todo",
    ]);
  });

  it("returns public IDs and names only: no internal IDs, no emails", async () => {
    vi.spyOn(goalsRepo, "getLinkedCards").mockResolvedValue([linked()]);
    vi.spyOn(reportingRepo, "getCardAssignees").mockResolvedValue([
      {
        cardId: 5,
        memberPublicId: "member_00001",
        userName: "Ana",
        userImage: null,
      },
    ]);
    vi.spyOn(reportingRepo, "getCardLabelNames").mockResolvedValue([
      { cardId: 5, name: "High" },
    ]);
    const { goals } = await service.list(boardInput);
    expect(goals).toEqual([
      {
        publicId: "goal_0000010",
        name: "Launch",
        description: null,
        status: "on_track",
        endDate: "2026-12-31",
        progress: { done: 0, total: 1 },
        cards: [
          {
            publicId: "card_0000005",
            cardNumber: 5,
            title: "Card",
            dueDate: null,
            list: { publicId: "list_0000001", name: "To Do" },
            status: "todo",
            priority: "high",
            assignees: [{ publicId: "member_00001", name: "Ana", image: null }],
          },
        ],
      },
    ]);
    expect(JSON.stringify(goals)).not.toMatch(/"id"|goalId|cardId|@/);
  });

  it.each([
    ["an unknown board", undefined],
    ["a deleted board", board({ deletedAt: new Date() })],
    ["a template", board({ type: "template" })],
  ])("is 404 for %s", async (_name, row) => {
    vi.spyOn(scheduleRepo, "getBoardForSchedule").mockResolvedValue(
      row as never,
    );
    await expect(service.list(boardInput)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("is 404, not 403, without access", async () => {
    vi.spyOn(permissions, "assertBoardAccess").mockImplementation(forbidden);
    await expect(service.list(boardInput)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe("create", () => {
  const input = { ...boardInput, fields: { name: "Launch" } };

  it("needs card:edit and returns the new goal", async () => {
    vi.spyOn(goalsRepo, "createGoal").mockResolvedValue(goalRow());
    await expect(service.create(input)).resolves.toMatchObject({
      publicId: "goal_0000010",
      progress: { done: 0, total: 0 },
    });
    expect(permissions.assertPermission).toHaveBeenCalledWith(
      expect.anything(),
      "u1",
      7,
      "card:edit",
    );
    expect(goalsRepo.createGoal).toHaveBeenCalledWith(expect.anything(), {
      boardId: 1,
      createdBy: "u1",
      max: 100,
      fields: { name: "Launch" },
    });
  });

  it("is 400 at the cap, only after access passes", async () => {
    vi.spyOn(goalsRepo, "createGoal").mockResolvedValue(null);
    await expect(service.create(input)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    vi.spyOn(permissions, "assertPermission").mockImplementation(forbidden);
    await expect(service.create(input)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe("goal writes", () => {
  it("hides a deleted goal as 404 on every write", async () => {
    vi.spyOn(goalsRepo, "getGoalWithBoard").mockResolvedValue({
      ...goalRow(),
      deletedAt: new Date(),
      board: board(),
    } as never);
    const updateSpy = vi.spyOn(goalsRepo, "updateGoal");
    await expect(
      service.update({ ...goalInput, fields: { name: "x" } }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove(goalInput)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      service.setLink({ ...goalInput, cardPublicId: "c", linked: true }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(updateSpy).not.toHaveBeenCalled();
    expect(goalsRepo.softDeleteGoal).not.toHaveBeenCalled();
  });

  it("is 404 for an unknown goal or one on a board the user cannot see", async () => {
    vi.spyOn(goalsRepo, "getGoalWithBoard").mockResolvedValue(undefined);
    await expect(service.remove(goalInput)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    vi.spyOn(goalsRepo, "getGoalWithBoard").mockResolvedValue({
      ...goalRow(),
      deletedAt: null,
      board: board(),
    } as never);
    vi.spyOn(permissions, "assertBoardAccess").mockImplementation(forbidden);
    await expect(service.remove(goalInput)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("links only cards on the goal's board", async () => {
    await service.setLink({
      ...goalInput,
      cardPublicId: "card_0000005",
      linked: true,
    });
    expect(goalsRepo.getActiveCardOnBoard).toHaveBeenCalledWith(
      expect.anything(),
      { cardPublicId: "card_0000005", boardId: 1 },
    );
    expect(goalsRepo.linkCard).toHaveBeenCalledWith(expect.anything(), {
      goalId: 10,
      cardId: 5,
    });

    vi.spyOn(goalsRepo, "getActiveCardOnBoard").mockResolvedValue(undefined);
    await expect(
      service.setLink({
        ...goalInput,
        cardPublicId: "elsewhere",
        linked: true,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("unlinks, and repeating a link or unlink succeeds", async () => {
    const args = { ...goalInput, cardPublicId: "card_0000005" };
    await service.setLink({ ...args, linked: true });
    await service.setLink({ ...args, linked: true });
    await service.setLink({ ...args, linked: false });
    await service.setLink({ ...args, linked: false });
    expect(goalsRepo.linkCard).toHaveBeenCalledTimes(2);
    expect(goalsRepo.unlinkCard).toHaveBeenCalledTimes(2);
  });

  it("soft deletes", async () => {
    await service.remove(goalInput);
    expect(goalsRepo.softDeleteGoal).toHaveBeenCalledWith(
      expect.anything(),
      10,
    );
  });
});
