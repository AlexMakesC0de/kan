import { PGlite } from "@electric-sql/pglite";
import { and, count, eq, isNull } from "drizzle-orm";
import { drizzle as drizzlePgLite } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { dbClient } from "@kan/db/client";
import { pgliteExtensions } from "@kan/db/client";
import * as goalsRepo from "@kan/db/ext/goals.repo";
import { extGoal } from "@kan/db/ext/schema";
import * as schema from "@kan/db/schema";

// A throwaway in-memory database, never the app's. PGLite runs one transaction at a
// time, so this proves the cap; the board row lock covers truly concurrent Postgres.
let db: dbClient;
let pglite: PGlite;
let boardId: number;

const uid = () => crypto.randomUUID().replaceAll("-", "").slice(0, 12);

beforeAll(async () => {
  pglite = new PGlite({ extensions: pgliteExtensions });
  const lite = drizzlePgLite(pglite, { schema });
  await migrate(lite, { migrationsFolder: "../../packages/db/migrations" });
  await migrate(lite, {
    migrationsFolder: "../../packages/db/migrations-ext",
    migrationsTable: "__drizzle_migrations_ext",
  });
  db = lite as unknown as dbClient;

  const suffix = uid();
  const [user] = await db
    .insert(schema.users)
    .values({
      id: crypto.randomUUID(),
      name: "Goal tester",
      email: `goals-${suffix}@example.com`,
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .returning();
  if (!user) throw new Error("user");
  const [workspace] = await db
    .insert(schema.workspaces)
    .values({
      publicId: uid(),
      name: "Goals",
      slug: `goals-${suffix}`,
      createdBy: user.id,
      createdAt: new Date(),
    })
    .returning();
  if (!workspace) throw new Error("workspace");
  const boardPublicId = uid();
  const [board] = await db
    .insert(schema.boards)
    .values({
      publicId: boardPublicId,
      name: "Board",
      slug: boardPublicId,
      createdBy: user.id,
      workspaceId: workspace.id,
    })
    .returning();
  if (!board) throw new Error("board");
  boardId = board.id;
}, 120_000);

afterAll(async () => {
  await pglite.close();
});

describe("goal cap", () => {
  it("never passes the cap when creates race", async () => {
    const max = 5;
    const results = await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        goalsRepo.createGoal(db, {
          boardId,
          createdBy: null,
          max,
          fields: { name: `Goal ${i}` },
        }),
      ),
    );
    expect(results.filter(Boolean)).toHaveLength(max);
    const [live] = await db
      .select({ n: count() })
      .from(extGoal)
      .where(and(eq(extGoal.boardId, boardId), isNull(extGoal.deletedAt)));
    expect(live?.n).toBe(max);
  });

  it("counts only live goals", async () => {
    const [first] = await goalsRepo.getGoals(db, boardId);
    if (!first) throw new Error("goal");
    await goalsRepo.softDeleteGoal(db, first.id);
    const again = await goalsRepo.createGoal(db, {
      boardId,
      createdBy: null,
      max: 5,
      fields: { name: "Replacement" },
    });
    expect(again?.name).toBe("Replacement");
  });
});
