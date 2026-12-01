import { and, eq, isNull } from "drizzle-orm";

import type { dbClient } from "../client";
import { activeCard } from "../repository/card.repo";
import { boards, cards, lists } from "../schema";
import { extCardSchedule } from "./schema";

// State only; the service decides whether the card counts as active and accessible.
export const getCardForSchedule = async (
  db: dbClient,
  cardPublicId: string,
) => {
  const [row] = await db
    .select({
      id: cards.id,
      createdBy: cards.createdBy,
      dueDate: cards.dueDate,
      deletedAt: cards.deletedAt,
      archivedAt: cards.archivedAt,
      listDeletedAt: lists.deletedAt,
      boardId: boards.id,
      boardType: boards.type,
      boardDeletedAt: boards.deletedAt,
      workspaceId: boards.workspaceId,
      startDate: extCardSchedule.startDate,
    })
    .from(cards)
    .innerJoin(lists, eq(cards.listId, lists.id))
    .innerJoin(boards, eq(lists.boardId, boards.id))
    .leftJoin(extCardSchedule, eq(extCardSchedule.cardId, cards.id))
    .where(eq(cards.publicId, cardPublicId))
    .limit(1);
  return row;
};

export const getBoardForSchedule = async (
  db: dbClient,
  boardPublicId: string,
) => {
  const [row] = await db
    .select({
      id: boards.id,
      type: boards.type,
      deletedAt: boards.deletedAt,
      workspaceId: boards.workspaceId,
    })
    .from(boards)
    .where(eq(boards.publicId, boardPublicId))
    .limit(1);
  return row;
};

export const getBoardSchedule = async (db: dbClient, boardId: number) =>
  db
    .select({
      cardPublicId: cards.publicId,
      startDate: extCardSchedule.startDate,
    })
    .from(extCardSchedule)
    .innerJoin(cards, eq(extCardSchedule.cardId, cards.id))
    .innerJoin(lists, eq(cards.listId, lists.id))
    .where(
      and(eq(lists.boardId, boardId), isNull(lists.deletedAt), activeCard),
    );

export const setStartDate = async (
  db: dbClient,
  args: { cardId: number; startDate: Date | null },
) => {
  if (args.startDate === null) {
    await db
      .delete(extCardSchedule)
      .where(eq(extCardSchedule.cardId, args.cardId));
    return;
  }
  await db
    .insert(extCardSchedule)
    .values({ cardId: args.cardId, startDate: args.startDate })
    .onConflictDoUpdate({
      target: extCardSchedule.cardId,
      set: { startDate: args.startDate, updatedAt: new Date() },
    });
};
