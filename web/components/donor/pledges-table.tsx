"use client";

import { cancelPledge, stopRecurring } from "@/app/actions/donor";
import type { DonorPledge, DonorRecurring } from "@/db/queries/donor";
import { confirmDialog } from "@/components/ui/dialogs";
import { useAction } from "@/components/ui/form";
import { NoteRow } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status";
import { formatQuantity } from "@/lib/format";
import { formatDay } from "@/lib/time";
import { WEEKDAYS } from "@/lib/validation";

/** What the donor promised to charities that asked for food */
export function PledgesTable({ rows }: { rows: DonorPledge[] }) {
  const action = useAction();
  const cancel = async (p: DonorPledge) => {
    const sure = await confirmDialog(`${p.charityName} will be told, and other donors can cover it.`, { title: "Cancel this pledge?", confirmLabel: "Cancel pledge", danger: true });
    if (sure) action.run(() => cancelPledge(p.id));
  };
  return (
    <div className="panel card">
      <div className="card-head">
        <h2 className="card-title">My Pledges</h2>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Charity</th>
              <th>Food</th>
              <th>Deliver To</th>
              <th>Delivery Date</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((p) => (
                <tr key={p.id}>
                  <td>
                    {p.charityName}
                    <span className="cell-sub">{p.charityPhone}</span>
                  </td>
                  <td>
                    {p.foodItem}
                    <span className="cell-sub">{formatQuantity(p.quantity, p.unit)}</span>
                  </td>
                  <td>{p.deliverTo}</td>
                  <td className="num">{formatDay(p.pickupDate)}</td>
                  <td>
                    <StatusBadge status={p.receivedAt ? "Received" : "Pledged"} />
                  </td>
                  <td>
                    {p.receivedAt ? (
                      "-"
                    ) : (
                      <button type="button" className="btn btn--danger" disabled={action.pending} onClick={() => cancel(p)}>
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <NoteRow colSpan={6}>You have not pledged to a charity&apos;s request yet.</NoteRow>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Donations that post themselves on chosen days. Hidden when there are none. */
export function RecurringTable({ rows }: { rows: DonorRecurring[] }) {
  const action = useAction();
  const stop = async (r: DonorRecurring) => {
    const sure = await confirmDialog("No new offers will be posted. Offers already made stay open.", { title: "Stop repeating this donation?", confirmLabel: "Stop", danger: true });
    if (sure) action.run(() => stopRecurring(r.id));
  };
  if (!rows.length) return null;
  return (
    <div className="panel card">
      <div className="card-head">
        <h2 className="card-title">Repeat Donations</h2>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Food</th>
              <th>Offered To</th>
              <th>Days</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>
                  {r.foodType} - {r.description}
                  <span className="cell-sub">{formatQuantity(r.quantity, r.unit)}</span>
                </td>
                <td>{r.charityName ?? "Every charity"}</td>
                <td>{r.weekdays.map((d) => WEEKDAYS[d]).join(", ")}</td>
                <td>
                  <button type="button" className="btn btn--danger" disabled={action.pending} onClick={() => stop(r)}>
                    Stop
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
