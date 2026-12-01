import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as scheduleRepo from "@kan/db/ext/schedule.repo";
import * as permissions from "@kan/server/utils/permissions";

import { ScheduleService } from "../schedule.service.js";

const cardRow = (over: Record<string, unknown> = {}) => ({
  id: 5,
  createdBy: "creator",
  dueDate: new Date("2026-12-10T17:00:00Z"),
  deletedAt: null,
  archivedAt: null,
  listDeletedAt: null,
  boardId: 1,
  boardType: "regular",
  boardDeletedAt: null,
  workspaceId: 7,
  startDate: null,
  ...over,
});

const boardRow = (over: Record<string, unknown> = {}) => ({
  id: 1,
  type: "regular",
  deletedAt: null,
  workspaceId: 7,
  ...over,
});

const forbidden = () => Promise.reject(new ForbiddenException("nope"));
const start = new Date("2026-12-05T00:00:00Z");

let service: ScheduleService;
let setSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(permissions, "assertPermission").mockResolvedValue(undefined);
  vi.spyOn(permissions, "assertCanEdit").mockResolvedValue(undefined);
  vi.spyOn(permissions, "assertBoardAccess").mockResolvedValue(undefined);
  vi.spyOn(scheduleRepo, "getCardForSchedule").mockResolvedValue(
    cardRow() as never,
  );
  vi.spyOn(scheduleRepo, "getBoardForSchedule").mockResolvedValue(
    boardRow() as never,
  );
  setSpy = vi.spyOn(scheduleRepo, "setStartDate").mockResolvedValue(undefined);
  service = new ScheduleService();
});

describe("setStartDate", () => {
  const input = { cardPublicId: "card_0000005", userId: "u1" };

  it("saves a start on or before the due date", async () => {
    await expect(
      service.setStartDate({ ...input, startDate: start }),
    ).resolves.toEqual({ startDate: start.toISOString() });
    expect(setSpy).toHaveBeenCalledWith(expect.anything(), {
      cardId: 5,
      startDate: start,
    });
  });

  it("clears the start date", async () => {
    await expect(
      service.setStartDate({ ...input, startDate: null }),
    ).resolves.toEqual({ startDate: null });
    expect(setSpy).toHaveBeenCalledWith(expect.anything(), {
      cardId: 5,
      startDate: null,
    });
  });

  it("rejects a start after the due date with a 400", async () => {
    await expect(
      service.setStartDate({
        ...input,
        startDate: new Date("2026-12-11T00:00:00Z"),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(setSpy).not.toHaveBeenCalled();
  });

  it("checks access before validating, so a hidden card is 404 not 400", async () => {
    vi.spyOn(permissions, "assertBoardAccess").mockImplementation(forbidden);
    await expect(
      service.setStartDate({
        ...input,
        startDate: new Date("2026-12-11T00:00:00Z"),
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("uses the creator rule for card:edit", async () => {
    await service.setStartDate({ ...input, startDate: start });
    expect(permissions.assertCanEdit).toHaveBeenCalledWith(
      expect.anything(),
      "u1",
      7,
      "card:edit",
      "creator",
    );
  });

  it("turns a missing permission into a 404", async () => {
    vi.spyOn(permissions, "assertCanEdit").mockImplementation(forbidden);
    await expect(
      service.setStartDate({ ...input, startDate: start }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it.each([
    ["an unknown card", undefined],
    ["a deleted card", cardRow({ deletedAt: new Date() })],
    ["an archived card", cardRow({ archivedAt: new Date() })],
    ["a card in a deleted list", cardRow({ listDeletedAt: new Date() })],
    ["a card on a deleted board", cardRow({ boardDeletedAt: new Date() })],
    ["a card on a template", cardRow({ boardType: "template" })],
  ])("is 404 for %s", async (_name, row) => {
    vi.spyOn(scheduleRepo, "getCardForSchedule").mockResolvedValue(
      row as never,
    );
    await expect(
      service.setStartDate({ ...input, startDate: start }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(setSpy).not.toHaveBeenCalled();
  });
});

describe("getStartDate", () => {
  it("returns the stored date or null and needs board:view", async () => {
    await expect(
      service.getStartDate({ cardPublicId: "card_0000005", userId: "u1" }),
    ).resolves.toEqual({ startDate: null });
    expect(permissions.assertPermission).toHaveBeenCalledWith(
      expect.anything(),
      "u1",
      7,
      "board:view",
    );
    vi.spyOn(scheduleRepo, "getCardForSchedule").mockResolvedValue(
      cardRow({ startDate: start }) as never,
    );
    await expect(
      service.getStartDate({ cardPublicId: "card_0000005", userId: "u1" }),
    ).resolves.toEqual({ startDate: start.toISOString() });
  });
});

describe("boardSchedule", () => {
  const input = { boardPublicId: "board_000001", userId: "u1" };

  it("returns public IDs and ISO dates only", async () => {
    vi.spyOn(scheduleRepo, "getBoardSchedule").mockResolvedValue([
      { cardPublicId: "card_0000005", startDate: start },
    ]);
    await expect(service.boardSchedule(input)).resolves.toEqual({
      items: [{ cardPublicId: "card_0000005", startDate: start.toISOString() }],
    });
  });

  it.each([
    ["an unknown board", undefined],
    ["a deleted board", boardRow({ deletedAt: new Date() })],
    ["a template", boardRow({ type: "template" })],
  ])("is 404 for %s", async (_name, row) => {
    vi.spyOn(scheduleRepo, "getBoardForSchedule").mockResolvedValue(
      row as never,
    );
    await expect(service.boardSchedule(input)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("is 404, not 403, without access", async () => {
    vi.spyOn(permissions, "assertPermission").mockImplementation(forbidden);
    await expect(service.boardSchedule(input)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
