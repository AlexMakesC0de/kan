import { type Config } from "drizzle-kit";

// Fork additions migrate separately so upstream migrations are never skipped or reordered.
export default {
  schema: "./src/ext/schema.ts",
  out: "./migrations-ext",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.POSTGRES_URL ?? "",
    ssl: process.env.NODE_ENV === "production" ? true : false,
  },
  migrations: {
    prefix: "timestamp",
    table: "__drizzle_migrations_ext",
  },
} satisfies Config;
