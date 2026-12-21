import type { Metadata } from "next";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { formatQuantity } from "@/lib/format";
import { requireRole } from "@/lib/session";
import { formatDay, formatNairobi, todayNairobi } from "@/lib/time";

export const metadata: Metadata = { title: "Pickups & Impact" };

type OfferRow = { id: number; donor: string; charity: string; foodType: string; quantity: string; unit: string; pickupAt: Date | null; expiry: string };
type MonthRow = { month: string; pickups: number; quantity: string | null; peopleFed: number | null };

const OFFER_COLUMNS = sql`o.id, d.name AS donor, c.name AS charity, o.food_type AS "foodType", o.quantity, o.unit, o.pickup_at AS "pickupAt", o.expiry::text AS expiry
  FROM donor_offers o JOIN users d ON d.id = o.donor_id JOIN users c ON c.id = o.charity_id`;

export default async function PickupsPage() {
  await requireRole("admin");
  const [late, expired, months, totals] = await Promise.all([
    db.execute(sql`SELECT ${OFFER_COLUMNS} WHERE o.status = 'Scheduled' AND o.pickup_at < now() ORDER BY o.pickup_at`),
    db.execute(sql`SELECT ${OFFER_COLUMNS} WHERE o.status = 'Pending' AND o.expiry < ${todayNairobi()}::date ORDER BY o.expiry DESC LIMIT 100`),
    db.execute(sql`
      SELECT to_char(coalesce(completed_at, created_at) AT TIME ZONE 'Africa/Nairobi', 'YYYY-MM') AS month,
             count(*)::int AS pickups, sum(quantity) AS quantity, sum(people_fed)::int AS "peopleFed"
      FROM donor_offers WHERE status = 'Completed'
      GROUP BY 1 ORDER BY 1 DESC LIMIT 24`),
    db.execute(sql`SELECT count(*)::int AS pickups, coalesce(sum(people_fed), 0)::int AS "peopleFed" FROM donor_offers WHERE status = 'Completed'`),
  ]);
  const lateRows = late.rows as OfferRow[];
  const expiredRows = expired.rows as OfferRow[];
  const monthRows = months.rows as MonthRow[];
  const total = totals.rows[0] as { pickups: number; peopleFed: number };

  const offerTable = (rows: OfferRow[], dateLabel: string, date: (r: OfferRow) => string, empty: string) => (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Offer</th>
            <th>Donor</th>
            <th>Charity</th>
            <th>Food</th>
            <th>{dateLabel}</th>
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((r) => (
              <tr key={r.id}>
                <td className="num">#{r.id}</td>
                <td>{r.donor}</td>
                <td>{r.charity}</td>
                <td>
                  {r.foodType}
                  <span className="cell-sub">{formatQuantity(Number(r.quantity), r.unit)}</span>
                </td>
                <td className="num">{date(r)}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={5} className="muted">
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Pickups &amp; Impact</h1>
          <p className="page-lede">Pickups that are overdue, food that expired unclaimed, and what completed pickups achieved.</p>
        </div>
      </div>
      <div className="stack">
        <div className="stat-grid">
          <div className="stat">
            <span className="stat-label">Late Pickups</span>
            <span className="stat-value">{lateRows.length}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Expired Unclaimed</span>
            <span className="stat-value">{expiredRows.length}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Completed Pickups</span>
            <span className="stat-value">{total.pickups}</span>
          </div>
          <div className="stat">
            <span className="stat-label">People Fed</span>
            <span className="stat-value">{total.peopleFed}</span>
          </div>
        </div>
        <div className="panel card">
          <div className="card-head">
            <h2 className="card-title">Late Pickups</h2>
          </div>
          {offerTable(lateRows, "Pickup Was Due", (r) => formatNairobi(r.pickupAt), "No late pickups.")}
        </div>
        <div className="panel card">
          <div className="card-head">
            <h2 className="card-title">Expired Unclaimed</h2>
          </div>
          {offerTable(expiredRows, "Expired", (r) => formatDay(r.expiry), "No expired offers.")}
        </div>
        <div className="panel card">
          <div className="card-head">
            <h2 className="card-title">Impact by Month</h2>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Completed Pickups</th>
                  <th>Quantity</th>
                  <th>People Fed</th>
                </tr>
              </thead>
              <tbody>
                {monthRows.length ? (
                  monthRows.map((m) => (
                    <tr key={m.month}>
                      <td className="num">{m.month}</td>
                      <td className="num">{m.pickups}</td>
                      <td className="num">{formatQuantity(Number(m.quantity ?? 0))}</td>
                      <td className="num">{m.peopleFed ?? 0}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="muted">
                      No completed pickups yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
