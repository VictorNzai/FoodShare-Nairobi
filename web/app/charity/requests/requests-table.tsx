"use client";

import { useState } from "react";
import { closeFoodNeed, dropPledge, markPledgeReceived } from "@/app/actions/charity";
import type { CharityNeed } from "@/db/queries/charity";
import { confirmDialog, Modal } from "@/components/ui/dialogs";
import { useAction } from "@/components/ui/form";
import { NoteRow } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status";
import { formatQuantity, withArea } from "@/lib/format";
import { formatDay } from "@/lib/time";

export function RequestsTable({ needs }: { needs: CharityNeed[] }) {
  const [shownId, setShownId] = useState<number | null>(null);
  const shown = needs.find((n) => n.id === shownId) ?? null;
  const action = useAction();
  const close = () => setShownId(null);

  // The confirm dialog opens on top of the details dialog
  const closeNeed = async (n: CharityNeed) => {
    const partly = n.pledges.some((p) => p.receivedAt);
    const sure = await confirmDialog(
      `${partly ? "It is kept as completed with what you received." : "It is permanently removed."} Donors who have not delivered yet are told.`,
      { title: "Close this request?", confirmLabel: "Close request", danger: true },
    );
    if (sure) action.run(() => closeFoodNeed(n.id), close);
  };
  const drop = async (id: number) => {
    const sure = await confirmDialog("The donor is told, and other donors can cover this part.", { title: "Remove this pledge?", confirmLabel: "Remove", danger: true });
    if (sure) action.run(() => dropPledge(id));
  };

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
                  <td className="num">
                    {formatQuantity(n.quantity, n.unit)}
                    {n.pledges.length ? <span className="cell-sub">{formatQuantity(n.pledged, n.unit)} pledged</span> : null}
                  </td>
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
                        <button type="button" className="btn btn--danger" disabled={action.pending} onClick={() => closeNeed(n)}>
                          Close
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

      <Modal open={shown !== null} onClose={close} title="Request Details">
        {shown ? (
          <>
            <dl className="detail-list">
              <dt>Food Item</dt>
              <dd>{shown.foodItem}</dd>
              <dt>Quantity</dt>
              <dd>
                {formatQuantity(shown.quantity, shown.unit)} ({formatQuantity(shown.pledged, shown.unit)} pledged)
              </dd>
              <dt>Pickup Location</dt>
              <dd>{withArea(shown.pickupLocation, shown.area)}</dd>
              <dt>Notes</dt>
              <dd>{shown.notes || "-"}</dd>
              <dt>Urgent</dt>
              <dd>{shown.urgent ? "Yes" : "No"}</dd>
              <dt>Date Posted</dt>
              <dd>{formatDay(shown.createdAt)}</dd>
              <dt>Status</dt>
              <dd>
                <StatusBadge status={shown.status} />
              </dd>
            </dl>
            <h3 className="card-title" style={{ margin: "1.25rem 0 0.75rem" }}>
              Pledges
            </h3>
            <ul className="inbox">
              {shown.pledges.length ? (
                shown.pledges.map((p) => (
                  <li key={p.id}>
                    <div>
                      <strong>{p.donorName}</strong> · {formatQuantity(p.quantity, shown.unit)} <StatusBadge status={p.receivedAt ? "Received" : "Pledged"} />
                    </div>
                    <div>
                      From {p.location} on {formatDay(p.date)} · {p.phone}
                    </div>
                    {p.notes ? <div>{p.notes}</div> : null}
                    {p.receivedAt || shown.status === "Completed" ? null : (
                      <div className="btn-row">
                        <button type="button" className="btn btn--solid" disabled={action.pending} onClick={() => action.run(() => markPledgeReceived(p.id))}>
                          Arrived
                        </button>
                        <button type="button" className="btn btn--danger" disabled={action.pending} onClick={() => drop(p.id)}>
                          Not Coming
                        </button>
                      </div>
                    )}
                  </li>
                ))
              ) : (
                <li className="muted">No donor has pledged yet.</li>
              )}
            </ul>
          </>
        ) : null}
        <div className="dialog-actions">
          <button type="button" className="btn btn--quiet" onClick={close}>
            Back
          </button>
        </div>
      </Modal>
    </div>
  );
}
