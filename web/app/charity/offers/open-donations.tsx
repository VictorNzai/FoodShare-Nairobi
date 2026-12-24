"use client";

import Link from "next/link";
import { useState } from "react";
import type { OpenDonation } from "@/db/queries/charity";
import { AreaFilter, inArea } from "@/components/ui/area";
import { formatQuantity } from "@/lib/format";
import { formatDay } from "@/lib/time";
import { PickupTimeModal } from "./accept-modal";

/** Donations offered to every charity. The first to claim one collects it. */
export function OpenDonations({ donations, verified, today }: { donations: OpenDonation[]; verified: boolean; today: string }) {
  const [area, setArea] = useState("");
  const [claiming, setClaiming] = useState<OpenDonation | null>(null);
  return (
    <section>
      <h2 className="card-title" style={{ marginBottom: "0.75rem" }}>
        Open Donations
      </h2>
      <AreaFilter items={donations} value={area} onChange={setArea} />
      {donations.length ? (
        <div className="card-grid">
          {inArea(donations, area).map((d) => (
            <div key={d.id} className="panel card card--stack">
              <p className="muted">
                {d.donorName}
                {d.area ? ` · ${d.area}` : ""}
              </p>
              <h3 className="card-heading">{d.description}</h3>
              <p className="muted">
                {d.foodType}: <strong>{formatQuantity(d.quantity, d.unit)}</strong>
              </p>
              <p className="muted">
                Expires: <strong>{d.expiry === today ? "Today" : formatDay(d.expiry)}</strong>
              </p>
              {d.notes ? <p className="muted">Notes: {d.notes}</p> : null}
              <div className="card-foot">
                {verified ? (
                  <button type="button" className="btn btn--solid" onClick={() => setClaiming(d)}>
                    Claim
                  </button>
                ) : (
                  <Link className="btn" href="/charity/profile">
                    Verify to Claim
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="muted">No open donations right now. You will be notified when a donor posts one.</p>
      )}
      <PickupTimeModal offer={claiming} mode="accept" today={today} onClose={() => setClaiming(null)} />
    </section>
  );
}
