import type { Metadata } from "next";
import Link from "next/link";
import { openNeeds } from "@/db/queries/needs";
import { StatusBadge } from "@/components/ui/status";
import { formatQuantity } from "@/lib/format";
import { requireRole } from "@/lib/session";
import { formatDay } from "@/lib/time";

export const metadata: Metadata = { title: "Charity Food Requests" };

export default async function CharityRequestsPage() {
  await requireRole("donor");
  const needs = await openNeeds();
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Charity Food Requests</h1>
          <p className="page-lede">What charities need right now. Pledge to fulfil a request.</p>
        </div>
      </div>
      {needs.length ? (
        <div className="card-grid">
          {needs.map((need) => (
            <div key={need.id} className="panel card card--stack">
              <p className="muted">
                {need.orgName} · {formatDay(need.createdAt)}
              </p>
              <h2 className="card-heading">
                {need.foodItem} {need.urgent ? <StatusBadge status="Urgent" /> : null}
              </h2>
              <p className="muted">
                Quantity: <strong>{formatQuantity(need.quantity, need.unit)}</strong>
              </p>
              <p className="muted">
                Pickup Location: <strong>{need.pickupLocation}</strong>
              </p>
              {need.notes ? <p className="muted">Notes: {need.notes}</p> : null}
              <div className="card-foot">
                <Link className="btn btn--solid" href={`/donor/requests/${need.id}`}>
                  View Details
                </Link>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="muted">No open requests from charities at this time.</p>
      )}
    </>
  );
}
