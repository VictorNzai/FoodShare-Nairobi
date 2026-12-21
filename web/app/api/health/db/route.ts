import { connection } from "next/server";
import { pool } from "@/lib/db";

// Round trip that proves read, write and transactions without touching the schema:
// everything happens in a temp table inside a transaction that is rolled back.
export async function GET() {
  await connection();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("CREATE TEMP TABLE health_check (id int GENERATED ALWAYS AS IDENTITY, note text) ON COMMIT DROP");
    const inserted = await client.query<{ id: number }>("INSERT INTO health_check (note) VALUES ($1) RETURNING id", ["ok"]);
    const read = await client.query<{ note: string }>("SELECT note FROM health_check WHERE id = $1", [inserted.rows[0].id]);
    const info = await client.query<{ version: string; db: string }>("SELECT version(), current_database() AS db");
    await client.query("ROLLBACK");
    return Response.json({ ok: read.rows[0]?.note === "ok", database: info.rows[0].db, version: info.rows[0].version });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("DB health check failed:", err);
    return Response.json({ ok: false, error: "database unreachable" }, { status: 503 });
  } finally {
    client.release();
  }
}
