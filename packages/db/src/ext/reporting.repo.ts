import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";

import type { dbClient } from "../client";
import * as boardMemberRepo from "../repository/boardMember.repo";
import { activeCard } from "../repository/card.repo";
import {
  boards,
  cardActivities,
  cards,
  cardsToLabels,
  cardToWorkspaceMembers,
  labels,
  lists,
  users,
  workspaceMembers,
} from "../schema";
import { extListStatus } from "./schema";

export interface AccessibleBoard {
  id: number;
  publicId: string;
  name: string;
  slug: string;
}

// Same rule as the boards page: admins see every regular board, others only boards they belong to.
export const getAccessibleBoards = async (
  db: dbClient,
  args: { workspaceId: number; userId: string; isWorkspaceAdmin: boolean },
): Promise<AccessibleBoard[]> => {
  const memberBoardIds = args.isWorkspaceAdmin
    ? undefined
    : await boardMemberRepo.getMemberBoardIds(db, {
        workspaceId: args.workspaceId,
        userId: args.userId,
      });

  if (memberBoardIds && memberBoardIds.length === 0) return [];

  return db
    .select({
      id: boards.id,
      publicId: boards.publicId,
      name: boards.name,
      slug: boards.slug,
    })
    .from(boards)
    .where(
      and(
        eq(boards.workspaceId, args.workspaceId),
        eq(boards.type, "regular"),
        eq(boards.isArchived, false),
        isNull(boards.deletedAt),
        memberBoardIds ? inArray(boards.id, memberBoardIds) : undefined,
      ),
    )
    .orderBy(boards.name);
};

export interface ScopedCard {
  id: number;
  publicId: string;
  title: string;
  dueDate: Date | null;
  createdAt: Date;
  listId: number;
  listPublicId: string;
  listName: string;
  storedStatus: string | null;
  boardId: number;
}

export const getScopedCards = async (
  db: dbClient,
  boardIds: number[],
): Promise<ScopedCard[]> => {
  if (boardIds.length === 0) return [];

  return db
    .select({
      id: cards.id,
      publicId: cards.publicId,
      title: cards.title,
      dueDate: cards.dueDate,
      createdAt: cards.createdAt,
      listId: lists.id,
      listPublicId: lists.publicId,
      listName: lists.name,
      storedStatus: extListStatus.status,
      boardId: lists.boardId,
    })
    .from(cards)
    .innerJoin(lists, eq(cards.listId, lists.id))
    .leftJoin(extListStatus, eq(extListStatus.listId, lists.id))
    .where(
      and(
        activeCard,
        isNull(lists.deletedAt),
        inArray(lists.boardId, boardIds),
      ),
    );
};

export const getCardLabelNames = async (db: dbClient, cardIds: number[]) => {
  if (cardIds.length === 0) return [];

  return db
    .select({ cardId: cardsToLabels.cardId, name: labels.name })
    .from(cardsToLabels)
    .innerJoin(labels, eq(cardsToLabels.labelId, labels.id))
    .where(
      and(inArray(cardsToLabels.cardId, cardIds), isNull(labels.deletedAt)),
    );
};

// Only active workspace members; assignments of removed members are ignored.
export const getCardAssignees = async (db: dbClient, cardIds: number[]) => {
  if (cardIds.length === 0) return [];

  return db
    .select({
      cardId: cardToWorkspaceMembers.cardId,
      memberPublicId: workspaceMembers.publicId,
      userName: users.name,
      userImage: users.image,
    })
    .from(cardToWorkspaceMembers)
    .innerJoin(
      workspaceMembers,
      eq(cardToWorkspaceMembers.workspaceMemberId, workspaceMembers.id),
    )
    .leftJoin(users, eq(workspaceMembers.userId, users.id))
    .where(
      and(
        inArray(cardToWorkspaceMembers.cardId, cardIds),
        isNull(workspaceMembers.deletedAt),
      ),
    );
};

// When each card last entered the list it is in now (move or unarchive); missing means since creation.
export const getCurrentListEntryTimes = async (
  db: dbClient,
  cardIds: number[],
) => {
  if (cardIds.length === 0) return [];

  return db
    .select({
      cardId: cardActivities.cardId,
      enteredAt: sql<Date>`max(${cardActivities.createdAt})`.mapWith(
        (value: string | Date) => new Date(value),
      ),
    })
    .from(cardActivities)
    .innerJoin(cards, eq(cardActivities.cardId, cards.id))
    .where(
      and(
        inArray(cardActivities.cardId, cardIds),
        or(
          eq(cardActivities.type, "card.updated.list"),
          eq(cardActivities.type, "card.unarchived"),
        ),
        eq(cardActivities.toListId, cards.listId),
      ),
    )
    .groupBy(cardActivities.cardId);
};

export const getRecentActivity = async (
  db: dbClient,
  args: { boardIds: number[]; limit: number },
) => {
  if (args.boardIds.length === 0) return [];

  return db
    .select({
      publicId: cardActivities.publicId,
      type: cardActivities.type,
      createdAt: cardActivities.createdAt,
      fromListId: cardActivities.fromListId,
      toListId: cardActivities.toListId,
      labelId: cardActivities.labelId,
      cardPublicId: cards.publicId,
      cardTitle: cards.title,
      boardId: lists.boardId,
      actorName: users.name,
      actorImage: users.image,
    })
    .from(cardActivities)
    .innerJoin(cards, eq(cardActivities.cardId, cards.id))
    .innerJoin(lists, eq(cards.listId, lists.id))
    .leftJoin(users, eq(cardActivities.createdBy, users.id))
    .where(
      and(
        isNull(cards.deletedAt),
        isNull(lists.deletedAt),
        inArray(lists.boardId, args.boardIds),
      ),
    )
    .orderBy(desc(cardActivities.createdAt), desc(cardActivities.id))
    .limit(args.limit);
};

export const getListsByIds = async (db: dbClient, listIds: number[]) => {
  if (listIds.length === 0) return [];
  return db
    .select({ id: lists.id, name: lists.name, boardId: lists.boardId })
    .from(lists)
    .where(inArray(lists.id, listIds));
};

export const getLabelsByIds = async (db: dbClient, labelIds: number[]) => {
  if (labelIds.length === 0) return [];
  return db
    .select({ id: labels.id, name: labels.name, boardId: labels.boardId })
    .from(labels)
    .where(inArray(labels.id, labelIds));
};

export const getBoardListsWithStatus = async (
  db: dbClient,
  boardId: number,
) =>
  db
    .select({
      id: lists.id,
      publicId: lists.publicId,
      name: lists.name,
      index: lists.index,
      storedStatus: extListStatus.status,
    })
    .from(lists)
    .leftJoin(extListStatus, eq(extListStatus.listId, lists.id))
    .where(and(eq(lists.boardId, boardId), isNull(lists.deletedAt)))
    .orderBy(lists.index);

export const getBoardListsWithStoredStatus = async (
  db: dbClient,
  boardIds: number[],
) => {
  if (boardIds.length === 0) return [];
  return db
    .select({
      boardId: lists.boardId,
      listName: lists.name,
      storedStatus: extListStatus.status,
    })
    .from(lists)
    .leftJoin(extListStatus, eq(extListStatus.listId, lists.id))
    .where(and(inArray(lists.boardId, boardIds), isNull(lists.deletedAt)));
};

export const upsertListStatuses = async (
  db: dbClient,
  args: {
    items: { listId: number; status: string }[];
    userId: string;
  },
) => {
  if (args.items.length === 0) return;
  const now = new Date();
  await db
    .insert(extListStatus)
    .values(
      args.items.map((item) => ({
        listId: item.listId,
        status: item.status,
        updatedAt: now,
        updatedBy: args.userId,
      })),
    )
    .onConflictDoUpdate({
      target: extListStatus.listId,
      set: {
        status: sql`excluded."status"`,
        updatedAt: now,
        updatedBy: args.userId,
      },
    });
};
