import {
  bigint,
  date,
  index,
  pgTable,
  primaryKey,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { cards, lists, users } from "../schema";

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
