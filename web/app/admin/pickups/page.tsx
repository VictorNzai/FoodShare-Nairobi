import type { Metadata } from "next";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { formatQuantity } from "@/lib/format";
import { requireRole } from "@/lib/session";
import { formatDay, formatNairobi, todayNairobi } from "@/lib/time";
import { ResolveButton } from "./resolve-button";

export const metadata: Metadata = { title: "Pickups & Impact" };

type OfferRow = { id: number; donor: string; charity: string | null; foodType: string; quantity: string; unit: string; pickupAt: Date | null; expiry: string; attempts: number };
type MonthRow = { month: string; pickups: number; kg: string | null; peopleFed: number | null };

const OFFER_COLUMNS = sql`o.id, d.name AS donor, c.name AS charity, o.food_type AS "foodType", o.quantity, o.unit, o.pickup_at AS "pickupAt", o.expiry::text AS expiry, o.pickup_code_attempts AS attempts
  FROM donor_offers o JOIN users d ON d.id = o.donor_id LEFT JOIN users c ON c.id = o.charity_id`;

export default async function PickupsPage() {
  await requireRole("admin");
  const [late, expired, months, totals] = await Promise.all([
    db.execute(sql`SELECT ${OFFER_COLUMNS} WHERE o.status = 'Scheduled' AND (o.pickup_at < now() OR o.pickup_code_attempts >= 5) ORDER BY o.pickup_at`),
    db.execute(sql`SELECT ${OFFER_COLUMNS} WHERE o.status = 'Expired' OR (o.status = 'Pending' AND o.expiry < ${todayNairobi()}::date) ORDER BY o.expiry DESC LIMIT 100`),
    db.execute(sql`
      SELECT to_char(coalesce(completed_at, created_at) AT TIME ZONE 'Africa/Nairobi', 'YYYY-MM') AS month,
             count(*)::int AS pickups, sum(CASE unit WHEN 'kg' THEN quantity WHEN 'g' THEN quantity / 1000 END) AS kg, sum(people_fed)::int AS "peopleFed"
      FROM donor_offers WHERE status = 'Completed'
      GROUP BY 1 ORDER BY 1 DESC LIMIT 24`),
    db.execute(sql`SELECT count(*)::int AS pickups, coalesce(sum(people_fed), 0)::int AS "peopleFed" FROM donor_offers WHERE status = 'Completed'`),
  ]);
  const lateRows = late.rows as OfferRow[];
  const expiredRows = expired.rows as OfferRow[];
  const monthRows = months.rows as MonthRow[];
  const total = totals.rows[0] as { pickups: number; peopleFed: number };

  const offerTable = (rows: OfferRow[], dateLabel: string, date: (r: OfferRow) => string, empty: string, resolvable = false) => (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Offer</th>
            <th>Donor</th>
            <th>Charity</th>
            <th>Food</th>
            <th>{dateLabel}</th>
            {resolvable ? <th>Action</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((r) => (
              <tr key={r.id}>
                <td className="num">#{r.id}</td>
                <td>{r.donor}</td>
                <td>{r.charity ?? "Any charity"}</td>
                <td>
                  {r.foodType}
                  <span className="cell-sub">{formatQuantity(Number(r.quantity), r.unit)}</span>
                </td>
                <td className="num">
                  {date(r)}
                  {resolvable && r.attempts >= 5 ? <span className="cell-sub">Too many wrong codes</span> : null}
                </td>
                {resolvable ? (
                  <td>
                    <ResolveButton offerId={r.id} />
                  </td>
                ) : null}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={resolvable ? 6 : 5} className="muted">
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
          <p className="page-lede">Pickups that need your help, food that expired unclaimed, and what completed pickups achieved.</p>
        </div>
      </div>
      <div className="stack">
        <div className="stat-grid">
          <div className="stat">
            <span className="stat-label">Stuck Pickups</span>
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
            <h2 className="card-title">Late or Stuck Pickups</h2>
          </div>
          {offerTable(lateRows, "Pickup Was Due", (r) => formatNairobi(r.pickupAt), "No late pickups.", true)}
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
                  <th>Weight</th>
                  <th>People Fed</th>
                </tr>
              </thead>
              <tbody>
                {monthRows.length ? (
                  monthRows.map((m) => (
                    <tr key={m.month}>
                      <td className="num">{m.month}</td>
                      <td className="num">{m.pickups}</td>
                      <td className="num">{formatQuantity(Number(m.kg ?? 0), "kg")}</td>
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
