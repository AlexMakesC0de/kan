import { HttpException, NotFoundException } from "@nestjs/common";

import * as scheduleRepo from "@kan/db/ext/schedule.repo";
import {
  assertBoardAccess,
  assertPermission,
} from "@kan/server/utils/permissions";

import { db } from "../../common/session.util.js";

export interface RuleBoard {
  id: number;
  type: string;
  workspaceId: number;
}

// Any access failure is a 404 so the response never confirms the resource exists.
export async function hideForbidden(
  message: string,
  check: () => Promise<void>,
) {
  try {
    await check();
  } catch (error) {
    if (error instanceof HttpException) throw new NotFoundException(message);
    throw error;
  }
}

export const isUsableBoard = (board: {
  type: string;
  deletedAt: Date | null;
}) => board.type === "regular" && !board.deletedAt;

// Resolve, check access, then require a live regular board: the board rule shared by phases 6 and 7.
export async function assertBoardRule(
  board: (RuleBoard & { deletedAt: Date | null }) | undefined,
  input: { userId: string; permission: "board:view" | "card:edit" },
  message: string,
): Promise<RuleBoard> {
  if (!board) throw new NotFoundException(message);
  await hideForbidden(message, async () => {
    await assertPermission(
      db,
      input.userId,
      board.workspaceId,
      input.permission,
    );
    await assertBoardAccess(db, input.userId, board);
  });
  if (!isUsableBoard(board)) throw new NotFoundException(message);
  return board;
}

export async function getRuleBoard(
  boardPublicId: string,
  input: { userId: string; permission: "board:view" | "card:edit" },
) {
  return assertBoardRule(
    await scheduleRepo.getBoardForSchedule(db, boardPublicId),
    input,
    "Board not found",
  );
}
