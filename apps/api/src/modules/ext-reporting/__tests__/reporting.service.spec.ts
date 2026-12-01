import { BadRequestException, NotFoundException } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as reportingRepo from "@kan/db/ext/reporting.repo";
import * as boardRepo from "@kan/db/repository/board.repo";
import * as permissionRepo from "@kan/db/repository/permission.repo";
import * as workspaceRepo from "@kan/db/repository/workspace.repo";
import * as permissions from "@kan/server/utils/permissions";

import { UpdateListStatusesSchema } from "../dto/reporting.dto.js";
import { ReportingService } from "../reporting.service.js";

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY);

const boardA = { id: 1, publicId: "boardA_00001", name: "A", slug: "a" };
const boardB = { id: 2, publicId: "boardB_00002", name: "B", slug: "b" };

const card = (over: Partial<reportingRepo.ScopedCard>) => ({
  id: 1,
  publicId: "card_0000001",
  title: "Card",
  dueDate: null,
  createdAt: daysAgo(30),
  listId: 10,
  listPublicId: "list_0000010",
  listName: "To Do",
  storedStatus: null,
  boardId: 1,
  ...over,
});

let service: ReportingService;

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(permissions, "assertPermission").mockResolvedValue(undefined);
  vi.spyOn(permissions, "assertBoardAccess").mockResolvedValue(undefined);
  vi.spyOn(workspaceRepo, "getByPublicId").mockResolvedValue({
    id: 7,
    deletedAt: null,
  } as never);
  vi.spyOn(permissionRepo, "getMemberWithRole").mockResolvedValue({
    id: 3,
    publicId: "member_00003",
    role: "member",
  } as never);
  vi.spyOn(reportingRepo, "getAccessibleBoards").mockResolvedValue([boardA]);
  vi.spyOn(reportingRepo, "getCardLabelNames").mockResolvedValue([]);
  vi.spyOn(reportingRepo, "getCardAssignees").mockResolvedValue([]);
  vi.spyOn(reportingRepo, "getCurrentListEntryTimes").mockResolvedValue([]);
  vi.spyOn(reportingRepo, "getBoardListsWithStoredStatus").mockResolvedValue(
    [],
  );
  service = new ReportingService();
});

const scope = { workspacePublicId: "ws_000000001", userId: "u1" };

describe("scope", () => {
  it("checks view permissions on the workspace", async () => {
    vi.spyOn(reportingRepo, "getScopedCards").mockResolvedValue([]);
    await service.summary(scope);
    expect(permissions.assertPermission).toHaveBeenCalledWith(
      expect.anything(),
      "u1",
      7,
      "board:view",
    );
    expect(permissions.assertPermission).toHaveBeenCalledWith(
      expect.anything(),
      "u1",
      7,
      "card:view",
    );
  });

  it("returns 404 for a board the user cannot access", async () => {
    await expect(
      service.summary({ ...scope, boardPublicId: boardB.publicId }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("returns 404 when the user is not a workspace member", async () => {
    vi.spyOn(permissionRepo, "getMemberWithRole").mockResolvedValue(
      undefined,
    );
    await expect(service.summary(scope)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe("summary", () => {
  it("counts completed by when the card entered its done list", async () => {
    vi.spyOn(reportingRepo, "getScopedCards").mockResolvedValue([
      card({ id: 1, listName: "Done" }), // moved in 2 days ago
      card({ id: 2, listName: "Done", createdAt: daysAgo(2) }), // created in done
      card({ id: 3, listName: "Done" }), // moved in 10 days ago
      card({ id: 4, listName: "Done" }), // no move, created 30 days ago
    ]);
    vi.spyOn(reportingRepo, "getCurrentListEntryTimes").mockResolvedValue([
      { cardId: 1, enteredAt: daysAgo(2) },
      { cardId: 3, enteredAt: daysAgo(10) },
    ]);

    const result = await service.summary(scope);
    expect(result.tiles.completed).toBe(2);
    expect(result.status.done).toBe(4);
  });

  it("uses the stored status over the list name", async () => {
    vi.spyOn(reportingRepo, "getScopedCards").mockResolvedValue([
      card({ listName: "Done", storedStatus: "in_progress" }),
    ]);
    const result = await service.summary(scope);
    expect(result.status).toEqual({ todo: 0, in_progress: 1, done: 0 });
  });

  it("puts cards without an active assignee in Unassigned", async () => {
    vi.spyOn(reportingRepo, "getScopedCards").mockResolvedValue([
      card({ id: 1, dueDate: daysAgo(1) }),
      card({ id: 2 }),
    ]);
    vi.spyOn(reportingRepo, "getCardAssignees").mockResolvedValue([
      {
        cardId: 2,
        memberPublicId: "member_00009",
        userName: "Benji",
        userImage: null,
      },
    ]);

    const result = await service.summary(scope);
    expect(result.workload).toEqual([
      { member: null, open: 1, overdue: 1 },
      {
        member: { publicId: "member_00009", name: "Benji", image: null },
        open: 1,
        overdue: 0,
      },
    ]);
    expect(result.tiles.overdue).toBe(1);
  });

  it("excludes done cards from overdue and priority", async () => {
    vi.spyOn(reportingRepo, "getScopedCards").mockResolvedValue([
      card({ listName: "Done", dueDate: daysAgo(3) }),
    ]);
    vi.spyOn(reportingRepo, "getCardLabelNames").mockResolvedValue([
      { cardId: 1, name: "High" },
    ]);
    const result = await service.summary(scope);
    expect(result.tiles.overdue).toBe(0);
    expect(result.priority.high).toBe(0);
  });
});

describe("activity", () => {
  it("hides list and label names from boards the user cannot access", async () => {
    vi.spyOn(reportingRepo, "getRecentActivity").mockResolvedValue([
      {
        publicId: "act_00000001",
        type: "card.updated.list",
        createdAt: new Date(),
        fromListId: 99,
        toListId: 10,
        labelId: 55,
        cardPublicId: "card_0000001",
        cardTitle: "Moved card",
        boardId: 1,
        actorName: "Ryan",
        actorImage: null,
      },
    ] as never);
    vi.spyOn(reportingRepo, "getListsByIds").mockResolvedValue([
      { id: 99, name: "Secret list", boardId: 2 },
      { id: 10, name: "To Do", boardId: 1 },
    ]);
    vi.spyOn(reportingRepo, "getLabelsByIds").mockResolvedValue([
      { id: 55, name: "Secret label", boardId: 2 },
    ]);

    const [item] = await service.activity({ ...scope, limit: 30 });
    expect(item?.fromListName).toBeNull();
    expect(item?.toListName).toBe("To Do");
    expect(item?.labelName).toBeNull();
    expect(item?.board.publicId).toBe(boardA.publicId);
  });
});

describe("list statuses", () => {
  beforeEach(() => {
    vi.spyOn(reportingRepo, "getBoardListsWithStatus").mockResolvedValue([
      {
        id: 10,
        publicId: "list_0000010",
        name: "Closed",
        index: 0,
        storedStatus: null,
      },
    ]);
    vi.spyOn(reportingRepo, "upsertListStatuses").mockResolvedValue();
  });

  it("returns defaults with isDefault", async () => {
    vi.spyOn(boardRepo, "getWorkspaceAndBoardIdByBoardPublicId").mockResolvedValue(
      { id: 1, workspaceId: 7, type: "regular", deletedAt: null } as never,
    );
    const result = await service.getListStatuses({
      boardPublicId: boardA.publicId,
      userId: "u1",
    });
    expect(result.items).toEqual([
      { publicId: "list_0000010", name: "Closed", status: "done", isDefault: true },
    ]);
  });

  it("requires board:edit to update", async () => {
    vi.spyOn(boardRepo, "getWorkspaceAndBoardIdByBoardPublicId").mockResolvedValue(
      { id: 1, workspaceId: 7, type: "regular", deletedAt: null } as never,
    );
    await service.updateListStatuses({
      boardPublicId: boardA.publicId,
      items: [{ listPublicId: "list_0000010", status: "todo" }],
      userId: "u1",
    });
    expect(permissions.assertPermission).toHaveBeenCalledWith(
      expect.anything(),
      "u1",
      7,
      "board:edit",
    );
  });

  it("rejects a list from another board", async () => {
    vi.spyOn(boardRepo, "getWorkspaceAndBoardIdByBoardPublicId").mockResolvedValue(
      { id: 1, workspaceId: 7, type: "regular", deletedAt: null } as never,
    );
    await expect(
      service.updateListStatuses({
        boardPublicId: boardA.publicId,
        items: [{ listPublicId: "list_other99", status: "done" }],
        userId: "u1",
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(reportingRepo.upsertListStatuses).not.toHaveBeenCalled();
  });

  it.each([
    [{ id: 1, workspaceId: 7, type: "template", deletedAt: null }],
    [{ id: 1, workspaceId: 7, type: "regular", deletedAt: new Date() }],
    [undefined],
  ])("returns 404 for template, deleted or missing boards", async (board) => {
    vi.spyOn(boardRepo, "getWorkspaceAndBoardIdByBoardPublicId").mockResolvedValue(
      board as never,
    );
    await expect(
      service.getListStatuses({ boardPublicId: boardA.publicId, userId: "u1" }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("rejects duplicate list IDs in the request body", () => {
    const parsed = UpdateListStatusesSchema.safeParse({
      items: [
        { listPublicId: "list_0000010", status: "done" },
        { listPublicId: "list_0000010", status: "todo" },
      ],
    });
    expect(parsed.success).toBe(false);
  });
});
