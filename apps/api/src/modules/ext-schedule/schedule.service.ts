import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import * as scheduleRepo from "@kan/db/ext/schedule.repo";
import {
  assertBoardAccess,
  assertCanEdit,
  assertPermission,
} from "@kan/server/utils/permissions";

import type { RuleBoard } from "./board-rule.js";
import { db } from "../../common/session.util.js";
import { getRuleBoard, hideForbidden, isUsableBoard } from "./board-rule.js";

@Injectable()
export class ScheduleService {
  async boardSchedule(input: { boardPublicId: string; userId: string }) {
    const board = await getRuleBoard(input.boardPublicId, {
      userId: input.userId,
      permission: "board:view",
    });

    const rows = await scheduleRepo.getBoardSchedule(db, board.id);
    return {
      items: rows.map((row) => ({
        cardPublicId: row.cardPublicId,
        startDate: row.startDate.toISOString(),
      })),
    };
  }

  async getStartDate(input: { cardPublicId: string; userId: string }) {
    const card = await this.getCard(input, (board) =>
      assertPermission(db, input.userId, board.workspaceId, "board:view"),
    );
    return { startDate: card.startDate?.toISOString() ?? null };
  }

  async setStartDate(input: {
    cardPublicId: string;
    userId: string;
    startDate: Date | null;
  }) {
    const card = await this.getCard(input, (board, createdBy) =>
      assertCanEdit(
        db,
        input.userId,
        board.workspaceId,
        "card:edit",
        createdBy,
      ),
    );
    if (input.startDate && card.dueDate && input.startDate > card.dueDate)
      throw new BadRequestException(
        "Start date must be on or before the due date",
      );

    await scheduleRepo.setStartDate(db, {
      cardId: card.id,
      startDate: input.startDate,
    });
    return { startDate: input.startDate?.toISOString() ?? null };
  }

  private async getCard(
    input: { cardPublicId: string; userId: string },
    permission: (board: RuleBoard, createdBy: string | null) => Promise<void>,
  ) {
    const message = "Card not found";
    const card = await scheduleRepo.getCardForSchedule(db, input.cardPublicId);
    if (!card) throw new NotFoundException(message);

    const board = {
      id: card.boardId,
      type: card.boardType,
      workspaceId: card.workspaceId,
    };
    await hideForbidden(message, async () => {
      await permission(board, card.createdBy);
      await assertBoardAccess(db, input.userId, board);
    });

    const usable =
      isUsableBoard({ type: card.boardType, deletedAt: card.boardDeletedAt }) &&
      !card.deletedAt &&
      !card.archivedAt &&
      !card.listDeletedAt;
    if (!usable) throw new NotFoundException(message);
    return card;
  }
}
