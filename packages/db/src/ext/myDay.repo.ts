import { and, eq, inArray, lt, sql } from "drizzle-orm";

import type { dbClient } from "../client";
import { boards, cards, lists, workspaces } from "../schema";
import { extListStatus, extMyDay } from "./schema";

// State only; the service decides whether the card counts as active and accessible.
export const getCardForPin = async (db: dbClient, cardPublicId: string) => {
  const [row] = await db
    .select({
      id: cards.id,
      deletedAt: cards.deletedAt,
      archivedAt: cards.archivedAt,
      listDeletedAt: lists.deletedAt,
      boardId: lists.boardId,
      workspacePublicId: workspaces.publicId,
    })
    .from(cards)
    .innerJoin(lists, eq(cards.listId, lists.id))
    .innerJoin(boards, eq(lists.boardId, boards.id))
    .innerJoin(workspaces, eq(boards.workspaceId, workspaces.id))
    .where(eq(cards.publicId, cardPublicId))
    .limit(1);
  return row;
};

export interface PinnedCardRow {
  id: number;
  publicId: string;
  title: string;
  dueDate: Date | null;
  deletedAt: Date | null;
  archivedAt: Date | null;
  listPublicId: string;
  listName: string;
  listDeletedAt: Date | null;
  storedStatus: string | null;
  boardId: number;
  pinnedAt: Date;
}

export const getPinnedCards = async (
  db: dbClient,
  args: { userId: string; day: string; boardIds: number[] },
): Promise<PinnedCardRow[]> => {
  if (args.boardIds.length === 0) return [];

  return db
    .select({
      id: cards.id,
      publicId: cards.publicId,
      title: cards.title,
      dueDate: cards.dueDate,
      deletedAt: cards.deletedAt,
      archivedAt: cards.archivedAt,
      listPublicId: lists.publicId,
      listName: lists.name,
      listDeletedAt: lists.deletedAt,
      storedStatus: extListStatus.status,
      boardId: lists.boardId,
      pinnedAt: extMyDay.createdAt,
    })
    .from(extMyDay)
    .innerJoin(cards, eq(extMyDay.cardId, cards.id))
    .innerJoin(lists, eq(cards.listId, lists.id))
    .leftJoin(extListStatus, eq(extListStatus.listId, lists.id))
    .where(
      and(
        eq(extMyDay.userId, args.userId),
        eq(extMyDay.day, args.day),
        inArray(lists.boardId, args.boardIds),
      ),
    )
    .orderBy(extMyDay.createdAt);
};

export const pinCard = async (
  db: dbClient,
  args: { userId: string; cardId: number; day: string; pruneBefore: string },
) => {
  await db.transaction(async (tx) => {
    await tx
      .insert(extMyDay)
      .values({ userId: args.userId, cardId: args.cardId, day: args.day })
      .onConflictDoNothing();
    await tx
      .delete(extMyDay)
      .where(
        and(
          eq(extMyDay.userId, args.userId),
          lt(extMyDay.day, args.pruneBefore),
        ),
      );
  });
};

export const unpinCard = async (
  db: dbClient,
  args: { userId: string; cardPublicId: string; day: string },
) => {
  await db
    .delete(extMyDay)
    .where(
      and(
        eq(extMyDay.userId, args.userId),
        eq(extMyDay.day, args.day),
        inArray(
          extMyDay.cardId,
          sql`(select ${cards.id} from ${cards} where ${cards.publicId} = ${args.cardPublicId})`,
        ),
      ),
    );
};
