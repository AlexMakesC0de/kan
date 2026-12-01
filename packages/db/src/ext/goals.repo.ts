import { and, asc, count, desc, eq, inArray, isNull } from "drizzle-orm";

import { generateUID } from "@kan/shared/utils";

import type { dbClient } from "../client";
import type { GOAL_STATUSES } from "./schema";
import { activeCard } from "../repository/card.repo";
import { boards, cards, lists } from "../schema";
import { extGoal, extGoalCard, extListStatus } from "./schema";

export type GoalStatus = (typeof GOAL_STATUSES)[number];

const goalColumns = {
  id: extGoal.id,
  publicId: extGoal.publicId,
  name: extGoal.name,
  description: extGoal.description,
  status: extGoal.status,
  endDate: extGoal.endDate,
};

export type GoalRow = Awaited<ReturnType<typeof getGoals>>[number];

export const getGoals = async (db: dbClient, boardId: number) =>
  db
    .select(goalColumns)
    .from(extGoal)
    .where(and(eq(extGoal.boardId, boardId), isNull(extGoal.deletedAt)))
    .orderBy(desc(extGoal.createdAt), desc(extGoal.id));

// State only; the service decides whether the goal and its board count as usable.
export const getGoalWithBoard = async (db: dbClient, goalPublicId: string) => {
  const [row] = await db
    .select({
      ...goalColumns,
      deletedAt: extGoal.deletedAt,
      board: {
        id: boards.id,
        type: boards.type,
        deletedAt: boards.deletedAt,
        workspaceId: boards.workspaceId,
      },
    })
    .from(extGoal)
    .innerJoin(boards, eq(extGoal.boardId, boards.id))
    .where(eq(extGoal.publicId, goalPublicId))
    .limit(1);
  return row;
};

// Only active cards in live lists; links to archived or deleted cards stay but are not returned.
export const getLinkedCards = async (db: dbClient, goalIds: number[]) => {
  if (goalIds.length === 0) return [];
  return db
    .select({
      goalId: extGoalCard.goalId,
      id: cards.id,
      publicId: cards.publicId,
      cardNumber: cards.cardNumber,
      title: cards.title,
      dueDate: cards.dueDate,
      listPublicId: lists.publicId,
      listName: lists.name,
      storedStatus: extListStatus.status,
    })
    .from(extGoalCard)
    .innerJoin(cards, eq(extGoalCard.cardId, cards.id))
    .innerJoin(lists, eq(cards.listId, lists.id))
    .leftJoin(extListStatus, eq(extListStatus.listId, lists.id))
    .where(
      and(
        inArray(extGoalCard.goalId, goalIds),
        isNull(lists.deletedAt),
        activeCard,
      ),
    )
    .orderBy(asc(lists.position), asc(cards.position), asc(cards.id));
};

export interface GoalFields {
  name?: string;
  description?: string | null;
  status?: GoalStatus;
  endDate?: string | null;
}

// Locks the board row so concurrent creates cannot both pass the cap.
export const createGoal = async (
  db: dbClient,
  args: {
    boardId: number;
    createdBy: string | null;
    max: number;
    fields: GoalFields & { name: string };
  },
) =>
  db.transaction(async (tx) => {
    await tx
      .select({ id: boards.id })
      .from(boards)
      .where(eq(boards.id, args.boardId))
      .for("update");
    const [live] = await tx
      .select({ n: count() })
      .from(extGoal)
      .where(and(eq(extGoal.boardId, args.boardId), isNull(extGoal.deletedAt)));
    if ((live?.n ?? 0) >= args.max) return null;
    const [goal] = await tx
      .insert(extGoal)
      .values({
        publicId: generateUID(),
        boardId: args.boardId,
        createdBy: args.createdBy,
        ...args.fields,
      })
      .returning(goalColumns);
    return goal ?? null;
  });

export const updateGoal = async (
  db: dbClient,
  goalId: number,
  fields: GoalFields,
) => {
  const [goal] = await db
    .update(extGoal)
    .set({ ...fields, updatedAt: new Date() })
    .where(eq(extGoal.id, goalId))
    .returning(goalColumns);
  return goal;
};

export const softDeleteGoal = async (db: dbClient, goalId: number) => {
  await db
    .update(extGoal)
    .set({ deletedAt: new Date() })
    .where(and(eq(extGoal.id, goalId), isNull(extGoal.deletedAt)));
};

export const getActiveCardOnBoard = async (
  db: dbClient,
  args: { cardPublicId: string; boardId: number },
) => {
  const [row] = await db
    .select({ id: cards.id })
    .from(cards)
    .innerJoin(lists, eq(cards.listId, lists.id))
    .where(
      and(
        eq(cards.publicId, args.cardPublicId),
        eq(lists.boardId, args.boardId),
        isNull(lists.deletedAt),
        activeCard,
      ),
    )
    .limit(1);
  return row;
};

export const linkCard = async (
  db: dbClient,
  args: { goalId: number; cardId: number },
) => {
  await db.insert(extGoalCard).values(args).onConflictDoNothing();
};

export const unlinkCard = async (
  db: dbClient,
  args: { goalId: number; cardId: number },
) => {
  await db
    .delete(extGoalCard)
    .where(
      and(
        eq(extGoalCard.goalId, args.goalId),
        eq(extGoalCard.cardId, args.cardId),
      ),
    );
};
