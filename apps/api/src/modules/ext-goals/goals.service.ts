import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import type { GoalFields, GoalRow } from "@kan/db/ext/goals.repo";
import type { ListStatus } from "@kan/shared/ext";
import * as goalsRepo from "@kan/db/ext/goals.repo";
import * as reportingRepo from "@kan/db/ext/reporting.repo";
import { createAvatarUrlResolver } from "@kan/server/utils/avatarUrls";
import { resolveListStatus, resolvePriority } from "@kan/shared/ext";

import { db } from "../../common/session.util.js";
import { assertBoardRule, getRuleBoard } from "../ext-schedule/board-rule.js";

export const MAX_GOALS_PER_BOARD = 100;

type Permission = "board:view" | "card:edit";

@Injectable()
export class GoalsService {
  async list(input: { boardPublicId: string; userId: string }) {
    const board = await getRuleBoard(input.boardPublicId, {
      userId: input.userId,
      permission: "board:view",
    });
    return { goals: await this.build(await goalsRepo.getGoals(db, board.id)) };
  }

  async create(input: {
    boardPublicId: string;
    userId: string;
    fields: GoalFields & { name: string };
  }) {
    const board = await getRuleBoard(input.boardPublicId, {
      userId: input.userId,
      permission: "card:edit",
    });
    const goal = await goalsRepo.createGoal(db, {
      boardId: board.id,
      createdBy: input.userId,
      max: MAX_GOALS_PER_BOARD,
      fields: input.fields,
    });
    if (!goal)
      throw new BadRequestException(
        `A board can have at most ${MAX_GOALS_PER_BOARD} goals`,
      );
    return this.buildOne(goal);
  }

  async update(input: {
    goalPublicId: string;
    userId: string;
    fields: GoalFields;
  }) {
    const goal = await this.getGoal(input, "card:edit");
    const updated = await goalsRepo.updateGoal(db, goal.id, input.fields);
    if (!updated) throw new NotFoundException("Goal not found");
    return this.buildOne(updated);
  }

  async remove(input: { goalPublicId: string; userId: string }) {
    const goal = await this.getGoal(input, "card:edit");
    await goalsRepo.softDeleteGoal(db, goal.id);
  }

  async setLink(input: {
    goalPublicId: string;
    cardPublicId: string;
    userId: string;
    linked: boolean;
  }) {
    const goal = await this.getGoal(input, "card:edit");
    const card = await goalsRepo.getActiveCardOnBoard(db, {
      cardPublicId: input.cardPublicId,
      boardId: goal.board.id,
    });
    if (!card) throw new NotFoundException("Card not found");
    const args = { goalId: goal.id, cardId: card.id };
    if (input.linked) await goalsRepo.linkCard(db, args);
    else await goalsRepo.unlinkCard(db, args);
  }

  private async getGoal(
    input: { goalPublicId: string; userId: string },
    permission: Permission,
  ) {
    const message = "Goal not found";
    const goal = await goalsRepo.getGoalWithBoard(db, input.goalPublicId);
    await assertBoardRule(
      goal?.board,
      { userId: input.userId, permission },
      message,
    );
    if (!goal || goal.deletedAt) throw new NotFoundException(message);
    return goal;
  }

  private async buildOne(goal: GoalRow) {
    const [built] = await this.build([goal]);
    if (!built) throw new NotFoundException("Goal not found");
    return built;
  }

  private async build(goals: GoalRow[]) {
    const links = await goalsRepo.getLinkedCards(
      db,
      goals.map((goal) => goal.id),
    );
    const cardIds = [...new Set(links.map((link) => link.id))];
    const [labelRows, assigneeRows] = await Promise.all([
      reportingRepo.getCardLabelNames(db, cardIds),
      reportingRepo.getCardAssignees(db, cardIds),
    ]);

    const labelsByCard = new Map<number, string[]>();
    for (const row of labelRows)
      labelsByCard.set(row.cardId, [
        ...(labelsByCard.get(row.cardId) ?? []),
        row.name,
      ]);

    const resolveAvatarUrl = createAvatarUrlResolver();
    const assigneesByCard = new Map<
      number,
      { publicId: string; name: string | null; image: string | null }[]
    >();
    for (const row of assigneeRows) {
      const image = row.userImage
        ? await resolveAvatarUrl(row.userImage)
        : null;
      assigneesByCard.set(row.cardId, [
        ...(assigneesByCard.get(row.cardId) ?? []),
        { publicId: row.memberPublicId, name: row.userName, image },
      ]);
    }

    return goals.map((goal) => {
      const cards = links
        .filter((link) => link.goalId === goal.id)
        .map((link) => ({
          publicId: link.publicId,
          cardNumber: link.cardNumber,
          title: link.title,
          dueDate: link.dueDate?.toISOString() ?? null,
          list: { publicId: link.listPublicId, name: link.listName },
          status: resolveListStatus(
            link.listName,
            link.storedStatus as ListStatus | null,
          ).status,
          priority: resolvePriority(labelsByCard.get(link.id) ?? []),
          assignees: assigneesByCard.get(link.id) ?? [],
        }));
      return {
        publicId: goal.publicId,
        name: goal.name,
        description: goal.description,
        status: goal.status,
        endDate: goal.endDate,
        progress: {
          done: cards.filter((card) => card.status === "done").length,
          total: cards.length,
        },
        cards,
      };
    });
  }
}
