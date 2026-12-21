import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set (run `neon env pull`)");

// Pooled (-pooler) Neon URL. Migrations use DATABASE_URL_UNPOOLED instead.
export const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });

// On Vercel Fluid compute, closes idle clients before the instance is suspended.
attachDatabasePool(pool);
