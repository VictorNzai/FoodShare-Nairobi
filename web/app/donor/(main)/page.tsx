import type { Metadata } from "next";
import Link from "next/link";
import { donorActivity, donorImpact } from "@/db/queries/donor";
import { openNeeds } from "@/db/queries/needs";
import { DonationsTable } from "@/components/donor/donations-table";
import { StatusBadge } from "@/components/ui/status";
import { formatQuantity } from "@/lib/format";
import { requireRole } from "@/lib/session";
import { formatDay } from "@/lib/time";
import { DONATION_STATUSES } from "@/lib/validation";

export const metadata: Metadata = { title: "Donor Dashboard" };

export default async function DonorDashboard() {
  const donor = await requireRole("donor");
  const [activity, needs] = await Promise.all([donorActivity(donor.id), openNeeds()]);
  const impact = donorImpact(activity);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Welcome back, {donor.name}</h1>
          <p className="page-lede">Your donations and what charities need right now.</p>
        </div>
        <div className="btn-row">
          <Link className="btn btn--solid" href="/donor/donate">
            Make a Donation
          </Link>
          <Link className="btn" href="/donor/charities">
            Browse Charities
          </Link>
          <Link className="btn" href="/donor/certificate">
            Donation Certificate
          </Link>
        </div>
      </div>

      <div className="stack">
        <div className="stat-grid">
          <Link className="stat" href="/donor/donations" title="View all donations">
            <span className="stat-label">Active Donations</span>
            <span className="stat-value">{impact.active}</span>
          </Link>
          <div className="stat">
            <span className="stat-label">Total Food Donated</span>
            <span className="stat-value">{formatQuantity(impact.totalDonated)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Charities Helped</span>
            <span className="stat-value">{impact.charitiesHelped}</span>
          </div>
          <Link className="stat" href="/donor/certificate" title="View your donation certificate">
            <span className="stat-label">People Fed</span>
            <span className="stat-value">{impact.peopleFed}</span>
          </Link>
        </div>

        <DonationsTable title="Active Donations" rows={activity} statuses={[...DONATION_STATUSES]} />

        <div className="panel card">
          <div className="card-head">
            <h2 className="card-title">Charity Food Requests</h2>
          </div>
          {needs.length ? (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Charity</th>
                    <th>Food Item</th>
                    <th>Quantity</th>
                    <th>Pickup Location</th>
                    <th>Date Posted</th>
                    <th>Notes</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {needs.map((need) => (
                    <tr key={need.id}>
                      <td>{need.orgName}</td>
                      <td>
                        {need.foodItem} {need.urgent ? <StatusBadge status="Urgent" /> : null}
                      </td>
                      <td className="num">{formatQuantity(need.quantity, need.unit)}</td>
                      <td>{need.pickupLocation}</td>
                      <td className="num">{formatDay(need.createdAt)}</td>
                      <td>{need.notes}</td>
                      <td>
                        <Link className="btn btn--solid" href={`/donor/requests/${need.id}`}>
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted">No open requests from charities at this time.</p>
          )}
        </div>
      </div>
    </>
  );
}
