import { defineConfig } from "drizzle-kit";

// Migrations run over the direct (unpooled) connection, as Neon recommends
try {
  process.loadEnvFile(".env.local");
} catch {
  // CI and Vercel set the variables directly
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./db/schema.ts",
  out: "./db/migrations",
  casing: "snake_case",
  dbCredentials: { url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL! },
  strict: true,
});
