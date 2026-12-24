import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { RESCUED } from "./reports";

async function rows<T>(query: ReturnType<typeof sql>) {
  return (await db.execute(query)).rows as T[];
}

export async function dashboardStats() {
  const [[stats], food] = await Promise.all([
    rows<{ donors: number; charities: number; pending: number }>(sql`
      SELECT
        (SELECT count(*)::int FROM users WHERE role = 'donor' AND status = 'active') AS donors,
        (SELECT count(*)::int FROM users WHERE role = 'charity' AND status = 'active') AS charities,
        (SELECT count(*)::int FROM charity_verifications WHERE status = 'pending') AS pending`),
    // Per unit: kilograms, liters and pieces cannot be added together
    rows<{ unit: string; quantity: number }>(sql`SELECT unit, sum(quantity)::float8 AS quantity FROM ${RESCUED} r GROUP BY unit ORDER BY unit`),
  ]);
  return { ...stats, food };
}

/** Donations offered each month, this month and the 11 before it (Nairobi time). Whole months, or the chart starts with a false dip. */
export function monthlyDonations() {
  return rows<{ month: string; count: number }>(sql`
    SELECT to_char(created_at AT TIME ZONE 'Africa/Nairobi', 'YYYY-MM') AS month, count(*)::int AS count
    FROM donor_offers
    WHERE created_at >= (date_trunc('month', now() AT TIME ZONE 'Africa/Nairobi') - interval '11 months') AT TIME ZONE 'Africa/Nairobi'
    GROUP BY 1 ORDER BY 1`);
}

export function donationsByCategory() {
  return rows<{ category: string; count: number }>(sql`
    SELECT food_type AS category, count(*)::int AS count FROM donor_offers GROUP BY 1 ORDER BY 2 DESC`);
}

export function recentFeedback() {
  return rows<{ id: number; createdAt: string; role: string | null; userId: number | null; name: string | null; category: string; rating: number | null; comment: string }>(sql`
    SELECT f.id, f.created_at AS "createdAt", u.role, f.user_id AS "userId", u.name, f.category, f.rating, f.comment
    FROM feedback f LEFT JOIN users u ON u.id = f.user_id
    ORDER BY f.created_at DESC LIMIT 200`);
}
