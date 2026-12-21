import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set (run `neon env pull`)");

// Pooled (-pooler) Neon URL. Migrations use DATABASE_URL_UNPOOLED instead.
export const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });

// On Vercel Fluid compute, closes idle clients before the instance is suspended.
attachDatabasePool(pool);

export const db = drizzle(pool, { schema, casing: "snake_case" });
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
