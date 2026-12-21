import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

async function rows<T>(query: ReturnType<typeof sql>) {
  return (await db.execute(query)).rows as T[];
}

export async function dashboardStats() {
  const [stats] = await rows<{ food: string | null; donors: number; charities: number; pending: number }>(sql`
    SELECT
      -- Food that reached a charity: collected offers plus general donations not cancelled
      (SELECT coalesce(sum(quantity), 0) FROM donor_offers WHERE status = 'Completed')
        + (SELECT coalesce(sum(quantity), 0) FROM food_donations WHERE status <> 'Cancelled') AS food,
      (SELECT count(*)::int FROM users WHERE role = 'donor' AND status = 'active') AS donors,
      (SELECT count(*)::int FROM users WHERE role = 'charity' AND status = 'active') AS charities,
      (SELECT count(*)::int FROM charity_verifications WHERE status = 'pending') AS pending`);
  return { ...stats, food: Number(stats.food ?? 0) };
}

/** Offers and donations made each month, for the last 12 months (Nairobi time) */
export function monthlyDonations() {
  return rows<{ month: string; count: number }>(sql`
    SELECT to_char(created_at AT TIME ZONE 'Africa/Nairobi', 'YYYY-MM') AS month, count(*)::int AS count
    FROM (SELECT created_at FROM donor_offers UNION ALL SELECT created_at FROM food_donations) d
    WHERE created_at >= now() - interval '12 months'
    GROUP BY 1 ORDER BY 1`);
}

export function donationsByCategory() {
  return rows<{ category: string; count: number }>(sql`
    SELECT category, count(*)::int AS count
    FROM (SELECT food_type AS category FROM donor_offers UNION ALL SELECT category FROM food_donations) d
    GROUP BY 1 ORDER BY 2 DESC`);
}

export function recentFeedback() {
  return rows<{ id: number; createdAt: string; role: string | null; userId: number | null; name: string | null; category: string; rating: number | null; comment: string }>(sql`
    SELECT f.id, f.created_at AS "createdAt", u.role, f.user_id AS "userId", u.name, f.category, f.rating, f.comment
    FROM feedback f LEFT JOIN users u ON u.id = f.user_id
    ORDER BY f.created_at DESC LIMIT 200`);
}
