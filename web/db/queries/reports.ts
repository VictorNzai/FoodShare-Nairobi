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
const LOCAL_DAY = sql.raw(`to_char(created_at AT TIME ZONE 'Africa/Nairobi', 'YYYY-MM-DD')`);

type Report = { filename: string; fields: string[]; rows: Record<string, unknown>[] };

async function rows(query: ReturnType<typeof sql>) {
  return (await db.execute(query)).rows as Record<string, unknown>[];
}

/** The CSV reports admins download, same columns and file names as before */
export async function buildReport(type: ReportType, start: string, end: string): Promise<Report> {
  const from = day(start);
  const to = nextDay(end);
  const inRange = (column: string) => sql`${sql.raw(column)} >= ${from}::timestamptz AND ${sql.raw(column)} < ${to}::timestamptz`;
  const range = `${start}_to_${end}`;

  switch (type) {
    case "donations":
      return {
        filename: `donation_trends_${range}.csv`,
        fields: ["date", "total_donations", "total_quantity", "unique_donors"],
        rows: await rows(sql`
          SELECT ${LOCAL_DAY} AS date, count(*) AS total_donations, sum(quantity) AS total_quantity, count(DISTINCT donor_id) AS unique_donors
          FROM food_donations WHERE ${inRange("created_at")}
          GROUP BY 1 ORDER BY 1`),
      };
    case "category":
      return {
        filename: `donations_by_category_${range}.csv`,
        fields: ["category", "unit", "count", "total_quantity"],
        rows: await rows(sql`
          SELECT category, unit, count(*) AS count, sum(quantity) AS total_quantity
          FROM food_donations WHERE ${inRange("created_at")}
          GROUP BY category, unit ORDER BY count DESC`),
      };
    case "users":
      // donations_count is donations made (donors) or offers received (charities)
      return {
        filename: `user_activity_${range}.csv`,
        fields: ["id", "name", "email", "type", "status", "donations_count"],
        rows: await rows(sql`
          SELECT u.id, u.name, u.email, u.role AS type, u.status,
            CASE WHEN u.role = 'donor'
              THEN (SELECT count(*) FROM food_donations f WHERE f.donor_id = u.id AND ${inRange("f.created_at")})
              ELSE (SELECT count(*) FROM donor_offers o WHERE o.charity_id = u.id AND ${inRange("o.created_at")})
            END AS donations_count
          FROM users u WHERE u.role IN ('donor', 'charity')
          ORDER BY u.role DESC, u.id`),
      };
    case "food":
      return {
        filename: `food_rescued_${range}.csv`,
        fields: ["id", "donor_id", "category", "description", "quantity", "unit", "expiry", "pickup_address", "notes", "status", "created_at", "updated_at"],
        rows: await rows(sql`
          SELECT id, donor_id, category, description, quantity, unit, expiry, pickup_address, notes, status, created_at, updated_at
          FROM food_donations WHERE ${inRange("created_at")}
          ORDER BY created_at DESC`),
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
      // The 20 busiest donors and the 20 busiest charities in the range
      return {
        filename: `top_donors_charities_${range}.csv`,
        fields: ["id", "name", "type", "total_donations"],
        rows: await rows(sql`
          (SELECT u.id, u.name, 'donor' AS type, count(f.id) AS total_donations
           FROM users u LEFT JOIN food_donations f ON f.donor_id = u.id AND ${inRange("f.created_at")}
           WHERE u.role = 'donor' GROUP BY u.id ORDER BY total_donations DESC LIMIT 20)
          UNION ALL
          (SELECT u.id, u.name, 'charity' AS type, count(o.id) AS total_donations
           FROM users u LEFT JOIN donor_offers o ON o.charity_id = u.id AND ${inRange("o.created_at")}
           WHERE u.role = 'charity' GROUP BY u.id ORDER BY total_donations DESC LIMIT 20)`),
      };
  }
}
