import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

import type { z } from "zod";
import type { reportQuerySchema } from "@/lib/validation";

export type ReportType = z.infer<typeof reportQuerySchema>["type"];

// Dates are Nairobi days: a range covers start 00:00 to the end of the end day, East Africa Time
const day = (d: string) => `${d}T00:00:00+03:00`;
const nextDay = (d: string) => {
  const next = new Date(`${d}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return day(next.toISOString().slice(0, 10));
};
const localDay = (column: string) => sql.raw(`to_char(${column} AT TIME ZONE 'Africa/Nairobi', 'YYYY-MM-DD')`);

/**
 * Food that reached a charity, from both routes: collected offers and pledges
 * the charity marked as arrived. A subquery to select FROM.
 */
export const RESCUED = sql`(
  SELECT 'offer' AS source, id, donor_id, charity_id, food_type AS category, description, quantity, unit, people_fed,
    coalesce(completed_at, updated_at) AS received_at
  FROM donor_offers WHERE status = 'Completed'
  UNION ALL
  SELECT 'pledge', p.id, p.donor_id, n.charity_id, 'Charity request', n.food_item, p.quantity, n.unit, NULL, p.received_at
  FROM food_need_pledges p JOIN food_needs n ON n.id = p.food_need_id WHERE p.received_at IS NOT NULL
)`;
// Kilograms, liters and pieces are never added together
const TOTALS = sql`
  coalesce(sum(CASE unit WHEN 'kg' THEN quantity WHEN 'g' THEN quantity / 1000 END), 0) AS total_kg,
  coalesce(sum(quantity) FILTER (WHERE unit IN ('l', 'liters')), 0) AS total_liters,
  coalesce(sum(quantity) FILTER (WHERE unit IN ('pieces', 'packs', 'other')), 0) AS total_items`;

type Report = { filename: string; fields: string[]; rows: Record<string, unknown>[] };

async function rows(query: ReturnType<typeof sql>) {
  return (await db.execute(query)).rows as Record<string, unknown>[];
}

/** The CSV reports admins download. "Offered" counts what donors posted; "rescued" what charities received. */
export async function buildReport(type: ReportType, start: string, end: string): Promise<Report> {
  const from = day(start);
  const to = nextDay(end);
  const inRange = (column: string) => sql`${sql.raw(column)} >= ${from}::timestamptz AND ${sql.raw(column)} < ${to}::timestamptz`;
  const range = `${start}_to_${end}`;

  switch (type) {
    case "donations":
      return {
        filename: `donation_trends_${range}.csv`,
        fields: ["date", "donations_offered", "unique_donors", "donations_collected"],
        rows: await rows(sql`
          SELECT ${localDay("created_at")} AS date, count(*) AS donations_offered, count(DISTINCT donor_id) AS unique_donors,
            count(*) FILTER (WHERE status = 'Completed') AS donations_collected
          FROM donor_offers WHERE ${inRange("created_at")}
          GROUP BY 1 ORDER BY 1`),
      };
    case "category":
      return {
        filename: `donations_by_category_${range}.csv`,
        fields: ["category", "donations", "total_kg", "total_liters", "total_items"],
        rows: await rows(sql`
          SELECT category, count(*) AS donations, ${TOTALS}
          FROM ${RESCUED} r WHERE ${inRange("received_at")}
          GROUP BY category ORDER BY donations DESC`),
      };
    case "users":
      // donations_count is donations made (donors) or offers received (charities)
      return {
        filename: `user_activity_${range}.csv`,
        fields: ["id", "name", "email", "type", "status", "donations_count"],
        rows: await rows(sql`
          SELECT u.id, u.name, u.email, u.role AS type, u.status,
            CASE WHEN u.role = 'donor'
              THEN (SELECT count(*) FROM donor_offers f WHERE f.donor_id = u.id AND ${inRange("f.created_at")})
              ELSE (SELECT count(*) FROM donor_offers o WHERE o.charity_id = u.id AND ${inRange("o.created_at")})
            END AS donations_count
          FROM users u WHERE u.role IN ('donor', 'charity') AND u.deleted_at IS NULL
          ORDER BY u.role DESC, u.id`),
      };
    case "food":
      return {
        filename: `food_rescued_${range}.csv`,
        fields: ["received_on", "source", "id", "donor", "charity", "category", "description", "quantity", "unit", "people_fed"],
        rows: await rows(sql`
          SELECT ${localDay("r.received_at")} AS received_on, r.source, r.id, d.name AS donor, c.name AS charity, r.category, r.description, r.quantity, r.unit, r.people_fed
          FROM ${RESCUED} r JOIN users d ON d.id = r.donor_id JOIN users c ON c.id = r.charity_id
          WHERE ${inRange("r.received_at")}
          ORDER BY r.received_at DESC`),
      };
    case "feedback":
      return {
        filename: `feedback_summary_${range}.csv`,
        fields: ["id", "user", "user_type", "category", "rating", "comment", "created_at"],
        rows: await rows(sql`
          SELECT f.id, coalesce(u.name, '') AS user, coalesce(u.role::text, '') AS user_type, f.category, f.rating, f.comment, f.created_at
          FROM feedback f LEFT JOIN users u ON u.id = f.user_id
          WHERE ${inRange("f.created_at")}
          ORDER BY f.created_at DESC`),
      };
    case "approvals":
      return {
        filename: `approvals_${range}.csv`,
        fields: ["id", "charity_name", "address", "contact", "status", "submitted_at"],
        rows: await rows(sql`
          SELECT v.id, u.name AS charity_name, v.address, v.contact, v.status, v.submitted_at
          FROM charity_verifications v JOIN users u ON u.id = v.charity_id
          WHERE ${inRange("v.submitted_at")}
          ORDER BY v.submitted_at DESC`),
      };
    case "top":
      // The 20 donors who gave most often and the 20 charities who received most often in the range
      return {
        filename: `top_donors_charities_${range}.csv`,
        fields: ["id", "name", "type", "total_donations"],
        rows: await rows(sql`
          (SELECT u.id, u.name, 'donor' AS type, count(f.id) AS total_donations
           FROM users u LEFT JOIN ${RESCUED} f ON f.donor_id = u.id AND ${inRange("f.received_at")}
           WHERE u.role = 'donor' AND u.deleted_at IS NULL GROUP BY u.id ORDER BY total_donations DESC LIMIT 20)
          UNION ALL
          (SELECT u.id, u.name, 'charity' AS type, count(o.id) AS total_donations
           FROM users u LEFT JOIN ${RESCUED} o ON o.charity_id = u.id AND ${inRange("o.received_at")}
           WHERE u.role = 'charity' AND u.deleted_at IS NULL GROUP BY u.id ORDER BY total_donations DESC LIMIT 20)`),
      };
  }
}
