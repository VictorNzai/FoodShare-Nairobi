"use client";

import { useState } from "react";
import { cancelFoodNeed, markNeedArrived } from "@/app/actions/charity";
import type { CharityNeed } from "@/db/queries/charity";
import { confirmDialog, Modal } from "@/components/ui/dialogs";
import { useAction } from "@/components/ui/form";
import { NoteRow } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status";
import { formatQuantity } from "@/lib/format";
import { formatDay } from "@/lib/time";

export function RequestsTable({ needs }: { needs: CharityNeed[] }) {
  const [shownId, setShownId] = useState<number | null>(null);
  const shown = needs.find((n) => n.id === shownId) ?? null;
  const action = useAction();

  const cancel = async (id: number) => {
    const sure = await confirmDialog("This cannot be undone and the request will be permanently removed.", {
      title: "Cancel this request?",
      confirmLabel: "Cancel request",
      danger: true,
    });
    if (sure) action.run(() => cancelFoodNeed(id), () => setShownId(null));
  };

  const details: Array<[string, React.ReactNode]> = shown
    ? [
        ["Food Item", shown.foodItem],
        ["Quantity", formatQuantity(shown.quantity, shown.unit)],
        ["Pickup Location", shown.pickupLocation],
        ["Notes", shown.notes || "-"],
        ["Urgent", shown.urgent ? "Yes" : "No"],
        ["Date Posted", formatDay(shown.createdAt)],
        ["Status", <StatusBadge key="s" status={shown.status} />],
        // The pledge, once a donor has made one
        ...(shown.donorName
          ? ([
              ["Donor", shown.donorName],
              ["Donor Pickup Location", shown.pledgeLocation],
              ["Pickup Date", formatDay(shown.pledgeDate)],
              ["Contact Phone", shown.pledgePhone],
              ["Donor Notes", shown.pledgeNotes || "-"],
            ] as Array<[string, React.ReactNode]>)
          : []),
      ]
    : [];

  return (
    <div className="panel card">
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Food Item</th>
              <th>Quantity</th>
              <th>Pickup Location</th>
              <th>Notes</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {needs.length ? (
              needs.map((n) => (
                <tr key={n.id}>
                  <td className="num">{formatDay(n.createdAt)}</td>
                  <td>
                    {n.foodItem} {n.urgent ? <StatusBadge status="Urgent" /> : null}
                  </td>
                  <td className="num">{formatQuantity(n.quantity, n.unit)}</td>
                  <td>{n.pickupLocation}</td>
                  <td>{n.notes}</td>
                  <td>
                    <StatusBadge status={n.status} />
                  </td>
                  <td>
                    <div className="btn-row">
                      <button type="button" className="btn btn--quiet" onClick={() => setShownId(n.id)}>
                        View Details
                      </button>
                      {n.status === "Completed" ? null : (
                        <button type="button" className="btn btn--danger" disabled={action.pending} onClick={() => cancel(n.id)}>
                          Cancel
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <NoteRow colSpan={7}>No food needs posted yet.</NoteRow>
            )}
          </tbody>
        </table>
      </div>

      <Modal open={shown !== null} onClose={() => setShownId(null)} title="Request Details">
        <dl className="detail-list">
          {details.map(([label, value]) => (
            <Pair key={label} label={label} value={value} />
          ))}
        </dl>
        <div className="dialog-actions">
          <button type="button" className="btn btn--quiet" onClick={() => setShownId(null)}>
            Close
          </button>
          {shown?.status === "Scheduled" ? (
            <button type="button" className="btn btn--solid" disabled={action.pending} onClick={() => action.run(() => markNeedArrived(shown.id), () => setShownId(null))}>
              Arrived
            </button>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}

function Pair({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  );
}
