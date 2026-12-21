import type { Metadata } from "next";
import Link from "next/link";
import { charityNeeds, charityOffers } from "@/db/queries/charity";
import { StatusBadge } from "@/components/ui/status";
import { formatQuantity } from "@/lib/format";
import { requireRole } from "@/lib/session";
import { formatDay } from "@/lib/time";

export const metadata: Metadata = { title: "Charity Dashboard" };

export default async function CharityDashboard() {
  const charity = await requireRole("charity");
  const [needs, offers] = await Promise.all([charityNeeds(charity.id), charityOffers(charity.id)]);

  const completedNeeds = needs.filter((n) => n.status === "Completed");
  const completedOffers = offers.filter((o) => o.status === "Completed");
  // Kilograms received: fulfilled needs plus collected offers measured in kg (or grams)
  const kg = [...completedNeeds, ...completedOffers].reduce(
    (sum, item) => sum + (item.unit === "kg" ? item.quantity : item.unit === "g" ? item.quantity / 1000 : 0),
    0,
  );
  const activity = [
    ...needs.map((n) => ({ key: `need-${n.id}`, date: n.createdAt, type: "Request", food: n.foodItem, urgent: n.urgent, quantity: formatQuantity(n.quantity, n.unit), place: n.pickupLocation, notes: n.notes, status: n.status })),
    ...offers.map((o) => ({ key: `offer-${o.id}`, date: o.createdAt, type: "Donor Offer", food: o.foodType, urgent: false, quantity: formatQuantity(o.quantity, o.unit), place: o.pickupAddress ?? "-", notes: o.notes, status: o.status })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 15);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Welcome, {charity.name}</h1>
          <p className="page-lede">Your food needs and the donations you have received.</p>
        </div>
        <div className="btn-row">
          <Link className="btn btn--solid" href="/charity/post-need">
            Post a New Food Need
          </Link>
          <Link className="btn" href="/charity/offers">
            Browse Donor Offers
          </Link>
        </div>
      </div>
      <div className="stack">
        <div className="stat-grid">
          <Link className="stat" href="/charity/requests">
            <span className="stat-label">Active Requests</span>
            <span className="stat-value">{needs.filter((n) => n.status === "Pending").length}</span>
          </Link>
          <div className="stat">
            <span className="stat-label">Total Donations Received</span>
            <span className="stat-value">{formatQuantity(Math.round(kg * 100) / 100, "kg")}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Total Benefactors</span>
            <span className="stat-value">{completedNeeds.length + completedOffers.length}</span>
          </div>
        </div>
        <div className="panel card">
          <div className="card-head">
            <h2 className="card-title">Recent Activity</h2>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Food Item</th>
                  <th>Quantity</th>
                  <th>Pickup Location</th>
                  <th>Notes</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {activity.length ? (
                  activity.map((a) => (
                    <tr key={a.key}>
                      <td className="num">{formatDay(a.date)}</td>
                      <td>{a.type}</td>
                      <td>
                        {a.food} {a.urgent ? <StatusBadge status="Urgent" /> : null}
                      </td>
                      <td className="num">{a.quantity}</td>
                      <td>{a.place}</td>
                      <td>{a.notes}</td>
                      <td>
                        <StatusBadge status={a.status} />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="muted">
                      No activity yet. Post a food need to get started.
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
