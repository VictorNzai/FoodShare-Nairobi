import type { Metadata } from "next";
import Link from "next/link";
import { donorActivity, donorImpact, donorPledges } from "@/db/queries/donor";
import { formatQuantity } from "@/lib/format";
import { requireRole } from "@/lib/session";
import { formatDay } from "@/lib/time";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Donation Certificate" };

export default async function CertificatePage() {
  const donor = await requireRole("donor");
  const [activity, pledges] = await Promise.all([donorActivity(donor.id), donorPledges(donor.id)]);
  const impact = donorImpact(activity, pledges);
  // A certificate lists only what a charity confirmed receiving
  const given = [
    ...activity
      .filter((a) => a.status === "Completed")
      .map((a) => ({ key: `offer-${a.id}`, date: a.completedAt ?? a.createdAt, charity: a.charityName, food: a.foodType, quantity: a.quantity, unit: a.unit, peopleFed: a.peopleFed })),
    ...pledges
      .filter((p) => p.receivedAt !== null)
      .map((p) => ({ key: `pledge-${p.id}`, date: p.receivedAt!, charity: p.charityName, food: p.foodItem, quantity: p.quantity, unit: p.unit, peopleFed: null })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <main className="certificate">
      <div className="btn-row no-print">
        <Link className="btn" href="/donor">
          &larr; Back to Dashboard
        </Link>
        <PrintButton />
      </div>

      <section className="panel card certificate-head">
        <p className="section-tag">FoodShare Nairobi</p>
        <h1 className="page-title">Donation Certificate</h1>
        <p className="muted">This certifies the food donated by</p>
        <p className="certificate-name">{donor.name}</p>
        <p className="muted">Issued {formatDay(new Date())}</p>
      </section>

      <div className="stat-grid">
        <div className="stat">
          <span className="stat-label">Food Donated</span>
          <span className="stat-value">{formatQuantity(impact.kg, "kg")}</span>
          {impact.other ? <span className="cell-sub">and {impact.other}</span> : null}
        </div>
        <div className="stat">
          <span className="stat-label">Collected Donations</span>
          <span className="stat-value">{impact.collected}</span>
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
                <th>People Fed</th>
              </tr>
            </thead>
            <tbody>
              {given.length ? (
                given.map((d) => (
                  <tr key={d.key}>
                    <td className="num">{formatDay(d.date)}</td>
                    <td>{d.charity ?? "-"}</td>
                    <td>{d.food}</td>
                    <td className="num">{formatQuantity(d.quantity, d.unit)}</td>
                    <td className="num">{d.peopleFed ?? "-"}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="muted">
                    No confirmed donations yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="muted" style={{ marginTop: "1rem" }}>
          Every donation listed was confirmed by the charity that received it. People fed is reported by that charity.
        </p>
      </section>
    </main>
  );
}
