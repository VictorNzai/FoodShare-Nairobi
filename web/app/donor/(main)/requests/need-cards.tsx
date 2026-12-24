"use client";

import Link from "next/link";
import { useState } from "react";
import type { Need } from "@/db/queries/needs";
import { AreaFilter, inArea } from "@/components/ui/area";
import { StatusBadge } from "@/components/ui/status";
import { formatQuantity, withArea } from "@/lib/format";
import { formatDay } from "@/lib/time";

export function NeedCards({ needs }: { needs: Need[] }) {
  const [area, setArea] = useState("");
  return (
    <>
      <AreaFilter items={needs} value={area} onChange={setArea} />
      <div className="card-grid">
        {inArea(needs, area).map((need) => (
          <div key={need.id} className="panel card card--stack">
            <p className="muted">
              {need.orgName} · {formatDay(need.createdAt)}
            </p>
            <h2 className="card-heading">
              {need.foodItem} {need.urgent ? <StatusBadge status="Urgent" /> : null}
            </h2>
            <p className="muted">
              Still needed: <strong>{formatQuantity(need.remaining, need.unit)}</strong>
              {need.remaining < need.quantity ? ` of ${formatQuantity(need.quantity, need.unit)}` : ""}
            </p>
            <p className="muted">
              Pickup Location: <strong>{withArea(need.pickupLocation, need.area)}</strong>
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
    </>
  );
}
