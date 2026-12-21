import type { Metadata } from "next";
import Link from "next/link";
import { donorActivity, donorImpact } from "@/db/queries/donor";
import { StatusBadge } from "@/components/ui/status";
import { formatQuantity } from "@/lib/format";
import { requireRole } from "@/lib/session";
import { formatDay } from "@/lib/time";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Donation Certificate" };

export default async function CertificatePage() {
  const donor = await requireRole("donor");
  const activity = await donorActivity(donor.id);
  const impact = donorImpact(activity);
  // Offers a charity turned down and cancelled donations were never given
  const given = activity.filter((a) => a.status !== "Denied" && a.status !== "Cancelled");

  return (
    <main className="certificate">
      <div className="btn-row no-print">
        <Link className="btn" href="/donor">
          &larr; Back to Dashboard
        </Link>
        <PrintButton />
      </div>

      <section className="panel card certificate-head">
        <p className="section-tag">FoodShare Kenya</p>
        <h1 className="page-title">Donation Certificate</h1>
        <p className="muted">This certifies the food donated by</p>
        <p className="certificate-name">{donor.name}</p>
        <p className="muted">Issued {formatDay(new Date())}</p>
      </section>

      <div className="stat-grid">
        <div className="stat">
          <span className="stat-label">Food Donated</span>
          <span className="stat-value">{formatQuantity(impact.totalDonated)}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Collected Donations</span>
          <span className="stat-value">{impact.pickups}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Charities Helped</span>
          <span className="stat-value">{impact.charitiesHelped}</span>
        </div>
        <div className="stat">
          <span className="stat-label">People Fed</span>
          <span className="stat-value">{impact.peopleFed}</span>
        </div>
      </div>

      <section className="panel card">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Charity</th>
                <th>Food</th>
                <th>Quantity</th>
                <th>Status</th>
                <th>People Fed</th>
              </tr>
            </thead>
            <tbody>
              {given.length ? (
                given.map((d) => (
                  <tr key={d.key}>
                    <td className="num">{formatDay(d.completedAt ?? d.createdAt)}</td>
                    <td>{d.charityName ?? "-"}</td>
                    <td>{d.foodType}</td>
                    <td className="num">{formatQuantity(d.quantity, d.unit)}</td>
                    <td>
                      <StatusBadge status={d.status} />
                    </td>
                    <td className="num">{d.peopleFed ?? "-"}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="muted">
                    No donations yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="muted" style={{ marginTop: "1rem" }}>
          Every offer and donation is listed with its status. &quot;Completed&quot; means a charity confirmed the pickup; people fed is reported by that charity.
        </p>
      </section>
    </main>
  );
}
