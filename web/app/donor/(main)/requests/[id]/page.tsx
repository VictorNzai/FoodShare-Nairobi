import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { lastPickup } from "@/db/queries/donor";
import { needById } from "@/db/queries/needs";
import { StatusBadge } from "@/components/ui/status";
import { formatQuantity, withArea } from "@/lib/format";
import { requireRole } from "@/lib/session";
import { formatDay, todayNairobi } from "@/lib/time";
import { PledgeButton } from "./pledge-button";

export const metadata: Metadata = { title: "Charity Request Details" };

export default async function RequestDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const donor = await requireRole("donor");
  const id = Number((await params).id);
  const need = Number.isInteger(id) && id > 0 ? await needById(id) : null;
  if (!need) notFound();

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Request Details</h1>
          <p className="page-lede">
            <Link className="link" href="/donor/requests">
              &larr; Back to Requests
            </Link>
          </p>
        </div>
      </div>
      <div className="panel card card--stack narrow">
        <p className="muted">
          {need.orgName} · {formatDay(need.createdAt)}
        </p>
        <h2 className="profile-name">
          {need.foodItem} {need.urgent ? <StatusBadge status="Urgent" /> : null}
        </h2>
        <p>
          Still needed: <strong>{formatQuantity(need.remaining, need.unit)}</strong>
          {need.remaining < need.quantity ? ` of ${formatQuantity(need.quantity, need.unit)}` : ""}
        </p>
        <p>
          Deliver To: <strong>{withArea(need.pickupLocation, need.area)}</strong>
        </p>
        {need.notes ? <p>Notes: {need.notes}</p> : null}
        <div className="card-foot" style={{ justifyContent: "flex-start" }}>
          {need.status === "Pending" ? (
            <PledgeButton needId={need.id} remaining={need.remaining} unit={need.unit} today={todayNairobi()} phone={donor.phone ?? ""} from={(await lastPickup(donor.id)).address} />
          ) : (
            <p className="muted">
              <StatusBadge status={need.status} /> Donors have already covered this request.
            </p>
          )}
        </div>
      </div>
    </>
  );
}
