import {
  bigint,
  bigserial,
  date,
  index,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { boards, cards, lists, users } from "../schema";

// Kept outside src/schema so upstream's drizzle config and migration journal never include it.
export const extListStatus = pgTable("ext_list_status", {
  listId: bigint("listId", { mode: "number" })
    .primaryKey()
    .references(() => lists.id, { onDelete: "cascade" }),
  status: varchar("status", { length: 20 }).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
  updatedBy: uuid("updatedBy").references(() => users.id, {
    onDelete: "set null",
  }),
}).enableRLS();

// "day" is the user's local date when pinned; reads only return the requested day.
export const extMyDay = pgTable(
  "ext_my_day",
  {
    userId: uuid("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    cardId: bigint("cardId", { mode: "number" })
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.cardId, table.day] }),
    index("ext_my_day_user_day_idx").on(table.userId, table.day),
  ],
).enableRLS();

// One row per card with a start date; clearing the date deletes the row.
export const extCardSchedule = pgTable("ext_card_schedule", {
  cardId: bigint("cardId", { mode: "number" })
    .primaryKey()
    .references(() => cards.id, { onDelete: "cascade" }),
  startDate: timestamp("startDate").notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
}).enableRLS();

export const GOAL_STATUSES = [
  "not_started",
  "on_track",
  "at_risk",
  "behind",
  "done",
  "cancelled",
] as const;

export const extGoalStatus = pgEnum("ext_goal_status", GOAL_STATUSES);

export const extGoal = pgTable(
  "ext_goal",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    publicId: varchar("publicId", { length: 12 }).notNull().unique(),
    boardId: bigint("boardId", { mode: "number" })
      .notNull()
      .references(() => boards.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    status: extGoalStatus("status").notNull().default("not_started"),
    endDate: date("endDate", { mode: "string" }),
    createdBy: uuid("createdBy").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().notNull(),
    deletedAt: timestamp("deletedAt"),
  },
  (table) => [index("ext_goal_board_idx").on(table.boardId)],
).enableRLS();

// Links survive archiving a card, so restoring it brings it back into the goal.
export const extGoalCard = pgTable(
  "ext_goal_card",
  {
    goalId: bigint("goalId", { mode: "number" })
      .notNull()
      .references(() => extGoal.id, { onDelete: "cascade" }),
    cardId: bigint("cardId", { mode: "number" })
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.goalId, table.cardId] }),
    index("ext_goal_card_card_idx").on(table.cardId),
  ],
).enableRLS();
