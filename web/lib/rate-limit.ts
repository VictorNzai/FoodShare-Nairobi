import "server-only";
import { inArray, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db";
import { rateLimits } from "@/db/schema";

/**
 * Count a hit against `key` and say whether it is still within `limit` hits
 * per `windowSeconds`. One atomic statement, so concurrent requests cannot
 * both slip under the limit.
 * ponytail: fixed window in Postgres; move to Upstash if this table gets hot.
 */
export async function withinLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const result = await db.execute<{ hits: number }>(sql`
    INSERT INTO rate_limits (key, hits, window_ends_at)
    VALUES (${key}, 1, now() + make_interval(secs => ${windowSeconds}))
    ON CONFLICT (key) DO UPDATE SET
      hits = CASE WHEN rate_limits.window_ends_at < now() THEN 1 ELSE rate_limits.hits + 1 END,
      window_ends_at = CASE WHEN rate_limits.window_ends_at < now() THEN EXCLUDED.window_ends_at ELSE rate_limits.window_ends_at END
    RETURNING hits`);
  return Number(result.rows[0].hits) <= limit;
}

/** Take back one hit: a successful login is not a guess, so it must not use up the tries of everyone on the same network. */
export async function forgiveHit(...keys: string[]) {
  await db.update(rateLimits).set({ hits: sql`greatest(${rateLimits.hits} - 1, 0)` }).where(inArray(rateLimits.key, keys));
}

/** The caller's IP. Vercel sets x-forwarded-for; the first entry is the client. */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "unknown";
}
