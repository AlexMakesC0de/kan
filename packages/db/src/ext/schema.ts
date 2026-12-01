import {
  bigint,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { lists, users } from "../schema";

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
