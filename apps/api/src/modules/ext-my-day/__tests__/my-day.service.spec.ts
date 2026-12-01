import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as myDayRepo from "@kan/db/ext/myDay.repo";
import * as reportingRepo from "@kan/db/ext/reporting.repo";
import * as permissionRepo from "@kan/db/repository/permission.repo";
import * as workspaceRepo from "@kan/db/repository/workspace.repo";
import * as permissions from "@kan/server/utils/permissions";

import { assertDayInWindow, shiftDay } from "../day.js";
import { MyDayService } from "../my-day.service.js";

const boardA = { id: 1, publicId: "boardA_00001", name: "A", slug: "a" };
const today = new Date().toISOString().slice(0, 10);

const pinned = (over: Partial<myDayRepo.PinnedCardRow> = {}) => ({
  id: 5,
  publicId: "card_0000005",
  title: "Pinned",
  dueDate: null,
  deletedAt: null,
  archivedAt: null,
  listPublicId: "list_0000010",
  listName: "To Do",
  listDeletedAt: null,
  storedStatus: null,
  boardId: 1,
  pinnedAt: new Date(),
  ...over,
});

const pinTarget = (over: Record<string, unknown> = {}) => ({
  id: 5,
  deletedAt: null,
  archivedAt: null,
  listDeletedAt: null,
  boardId: 1,
  workspacePublicId: "ws_000000001",
  ...over,
});

let service: MyDayService;

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(permissions, "assertPermission").mockResolvedValue(undefined);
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
  vi.spyOn(myDayRepo, "pinCard").mockResolvedValue(undefined);
  vi.spyOn(myDayRepo, "unpinCard").mockResolvedValue(undefined);
  service = new MyDayService();
});

describe("day window", () => {
  const now = new Date("2026-12-01T12:00:00Z");

  it("accepts the UTC date and one day either side", () => {
    for (const day of ["2026-11-30", "2026-12-01", "2026-12-02"])
      expect(() => assertDayInWindow(day, now)).not.toThrow();
  });

  it("rejects days further away and impossible dates", () => {
    for (const day of ["2026-11-29", "2026-12-03", "2026-02-30"])
      expect(() => assertDayInWindow(day, now)).toThrow(BadRequestException);
  });

  it("shifts across month and year ends", () => {
    expect(shiftDay("2027-01-01", -1)).toBe("2026-12-31");
    expect(shiftDay("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("returns 400 from every call for a day outside the window", async () => {
    const input = { day: "2020-01-01", userId: "u1" };
    await expect(
      service.list({ ...input, workspacePublicId: "ws_000000001" }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.pin({ ...input, cardPublicId: "card_0000005" }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.unpin({ ...input, cardPublicId: "card_0000005" }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe("list", () => {
  const input = { workspacePublicId: "ws_000000001", day: today, userId: "u1" };

  it("asks only for the caller's pins on the requested day and accessible boards", async () => {
    const spy = vi
      .spyOn(myDayRepo, "getPinnedCards")
      .mockResolvedValue([pinned()]);
    const result = await service.list(input);
    expect(spy).toHaveBeenCalledWith(expect.anything(), {
      userId: "u1",
      day: today,
      boardIds: [1],
    });
    expect(result.items).toEqual([
      {
        card: { publicId: "card_0000005", title: "Pinned", dueDate: null },
        board: { publicId: "boardA_00001", name: "A", slug: "a" },
        list: { publicId: "list_0000010", name: "To Do" },
        status: "todo",
        priority: "none",
      },
    ]);
  });

  it("keeps a pinned card that moved to Done, shown as done", async () => {
    vi.spyOn(myDayRepo, "getPinnedCards").mockResolvedValue([
      pinned({ listName: "Done" }),
    ]);
    const result = await service.list(input);
    expect(result.items[0]?.status).toBe("done");
  });

  it("hides pins whose card, list or board is no longer active or accessible", async () => {
    vi.spyOn(myDayRepo, "getPinnedCards").mockResolvedValue([
      pinned({ id: 1, archivedAt: new Date() }),
      pinned({ id: 2, deletedAt: new Date() }),
      pinned({ id: 3, listDeletedAt: new Date() }),
      pinned({ id: 4, boardId: 2 }),
    ]);
    const result = await service.list(input);
    expect(result.items).toEqual([]);
  });

  it("asks for nothing once the user can no longer see any board", async () => {
    vi.spyOn(reportingRepo, "getAccessibleBoards").mockResolvedValue([]);
    const spy = vi.spyOn(myDayRepo, "getPinnedCards").mockResolvedValue([]);
    await service.list(input);
    expect(spy).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ boardIds: [] }),
    );
  });

  it("never exposes internal IDs", async () => {
    vi.spyOn(myDayRepo, "getPinnedCards").mockResolvedValue([pinned()]);
    const json = JSON.stringify(await service.list(input));
    expect(json).not.toMatch(/"id"|"boardId"|"cardId"|"listId"/);
  });
});

describe("pin", () => {
  const input = { cardPublicId: "card_0000005", day: today, userId: "u1" };

  it("pins for the day and prunes rows older than the day before", async () => {
    vi.spyOn(myDayRepo, "getCardForPin").mockResolvedValue(pinTarget());
    await service.pin(input);
    expect(myDayRepo.pinCard).toHaveBeenCalledWith(expect.anything(), {
      userId: "u1",
      cardId: 5,
      day: today,
      pruneBefore: shiftDay(today, -1),
    });
  });

  it("is idempotent", async () => {
    vi.spyOn(myDayRepo, "getCardForPin").mockResolvedValue(pinTarget());
    await service.pin(input);
    await expect(service.pin(input)).resolves.toBeUndefined();
  });

  it.each([
    ["missing", undefined],
    ["archived", pinTarget({ archivedAt: new Date() })],
    ["deleted", pinTarget({ deletedAt: new Date() })],
    ["in a deleted list", pinTarget({ listDeletedAt: new Date() })],
    // Templates and archived or inaccessible boards are absent from the accessible list.
    ["on a board the user cannot see", pinTarget({ boardId: 2 })],
  ])("returns 404 for a card that is %s", async (_label, target) => {
    vi.spyOn(myDayRepo, "getCardForPin").mockResolvedValue(target);
    await expect(service.pin(input)).rejects.toBeInstanceOf(NotFoundException);
    expect(myDayRepo.pinCard).not.toHaveBeenCalled();
  });

  it("returns 404, not 403, for a workspace the user cannot view", async () => {
    vi.spyOn(myDayRepo, "getCardForPin").mockResolvedValue(pinTarget());
    vi.spyOn(permissions, "assertPermission").mockRejectedValue(
      new ForbiddenException(),
    );
    await expect(service.pin(input)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe("unpin", () => {
  it("removes the caller's row without checking card access", async () => {
    const lookup = vi.spyOn(myDayRepo, "getCardForPin");
    await service.unpin({
      cardPublicId: "card_0000005",
      day: today,
      userId: "u1",
    });
    expect(lookup).not.toHaveBeenCalled();
    expect(myDayRepo.unpinCard).toHaveBeenCalledWith(expect.anything(), {
      cardPublicId: "card_0000005",
      day: today,
      userId: "u1",
    });
  });
});
