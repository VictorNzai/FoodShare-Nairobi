"use client";

import { useState } from "react";
import { cancelPickup, confirmPickup, denyOffer } from "@/app/actions/charity";
import type { CharityOffer } from "@/db/queries/charity";
import { confirmDialog, Modal } from "@/components/ui/dialogs";
import { useAction, useSubmit } from "@/components/ui/form";
import { NoteRow } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status";
import { formatQuantity, withArea } from "@/lib/format";
import { formatDay, formatNairobi } from "@/lib/time";
import { PickupTimeModal } from "./accept-modal";

const DAY = 86_400_000;

/** Pending offers near or past their expiry date are flagged under the food item */
function ExpiryNote({ offer, today }: { offer: CharityOffer; today: string }) {
  if (offer.status !== "Pending") return null;
  const daysLeft = (Date.parse(offer.expiry) - Date.parse(today)) / DAY;
  if (daysLeft < 0) return <span className="cell-sub"><StatusBadge status="Expired" /></span>;
  if (daysLeft <= 2) return <span className="cell-sub"><StatusBadge status="Expires soon" /> {formatDay(offer.expiry)}</span>;
  return null;
}

export function OffersTable({ offers, today }: { offers: CharityOffer[]; today: string }) {
  const [shownId, setShownId] = useState<number | null>(null);
  const [step, setStep] = useState<"details" | "accept" | "move" | "confirm">("details");
  const shown = offers.find((o) => o.id === shownId) ?? null;
  const action = useAction();
  const close = () => setShownId(null);
  const back = () => setStep("details");
  const confirm = useSubmit(confirmPickup, { onSuccess: close });

  const deny = async (id: number) => {
    const sure = await confirmDialog("The donor's offer will be turned down.", { title: "Deny this offer?", confirmLabel: "Deny", danger: true });
    if (sure) action.run(() => denyOffer(id), close);
  };
  const cancel = async (o: CharityOffer) => {
    const sure = await confirmDialog(o.open ? "The donor is told, and other charities can claim the food." : "The donor is told that you cannot collect.", { title: "Cancel this pickup?", confirmLabel: "Cancel pickup", danger: true });
    if (sure) action.run(() => cancelPickup(o.id), close);
  };
  const open = (id: number) => {
    setStep("details");
    setShownId(id);
  };

  return (
    <div className="panel card">
      <div className="card-head">
        <h2 className="card-title">Your Offers &amp; Pickups</h2>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Donor</th>
              <th>Food Item</th>
              <th>Quantity</th>
              <th>Message</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {offers.length ? (
              offers.map((o) => (
                <tr key={o.id}>
                  <td className="num">{formatDay(o.createdAt)}</td>
                  <td>{o.donorName}</td>
                  <td>
                    {o.foodType}
                    <ExpiryNote offer={o} today={today} />
                  </td>
                  <td className="num">{formatQuantity(o.quantity, o.unit)}</td>
                  <td>{o.notes}</td>
                  <td>
                    <StatusBadge status={o.status} />
                    {o.status === "Scheduled" && o.pickupAt ? <span className="cell-sub">Pickup {formatNairobi(o.pickupAt)}</span> : null}
                  </td>
                  <td>
                    <div className="btn-row">
                      <button type="button" className="btn btn--quiet" onClick={() => open(o.id)}>
                        View Details
                      </button>
                      {o.status === "Pending" ? (
                        <button type="button" className="btn btn--danger" disabled={action.pending} onClick={() => deny(o.id)}>
                          Deny
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <NoteRow colSpan={7}>No donor offers at this time.</NoteRow>
            )}
          </tbody>
        </table>
      </div>

      <Modal open={shown !== null && step === "details"} onClose={close} title="Offer Details">
        {shown ? (
          <>
            <dl className="detail-list">
              <dt>Donor</dt>
              <dd>{shown.donorName}</dd>
              {shown.donorPhone ? (
                <>
                  <dt>Donor Phone</dt>
                  <dd>{shown.donorPhone}</dd>
                </>
              ) : null}
              <dt>Food Type</dt>
              <dd>{shown.foodType}</dd>
              <dt>Description</dt>
              <dd>{shown.description || "-"}</dd>
              <dt>Quantity</dt>
              <dd>{formatQuantity(shown.quantity, shown.unit)}</dd>
              <dt>Expiry Date</dt>
              <dd>{formatDay(shown.expiry)}</dd>
              <dt>Pickup Address</dt>
              <dd>{withArea(shown.pickupAddress ?? "Shared once you accept the offer", shown.area)}</dd>
              <dt>Notes</dt>
              <dd>{shown.notes || "-"}</dd>
              {shown.status === "Scheduled" && shown.pickupAt ? (
                <>
                  <dt>Pickup Time</dt>
                  <dd>{formatNairobi(shown.pickupAt)}</dd>
                </>
              ) : null}
              {shown.status === "Completed" && shown.peopleFed != null ? (
                <>
                  <dt>People Fed</dt>
                  <dd>{shown.peopleFed}</dd>
                </>
              ) : null}
              <dt>Status</dt>
              <dd>
                <StatusBadge status={shown.status} />
              </dd>
            </dl>
            <div className="dialog-actions">
              <button type="button" className="btn btn--quiet" onClick={close}>
                Close
              </button>
              {shown.status === "Pending" ? (
                <>
                  <button type="button" className="btn btn--danger" disabled={action.pending} onClick={() => deny(shown.id)}>
                    Deny
                  </button>
                  {shown.expiry >= today ? (
                    <button type="button" className="btn btn--solid" onClick={() => setStep("accept")}>
                      Accept
                    </button>
                  ) : null}
                </>
              ) : null}
              {shown.status === "Scheduled" ? (
                <>
                  <button type="button" className="btn btn--danger" disabled={action.pending} onClick={() => cancel(shown)}>
                    Cancel Pickup
                  </button>
                  <button type="button" className="btn" onClick={() => setStep("move")}>
                    Change Time
                  </button>
                  <button type="button" className="btn btn--solid" onClick={() => setStep("confirm")}>
                    Confirm Pickup
                  </button>
                </>
              ) : null}
            </div>
          </>
        ) : null}
      </Modal>

      <PickupTimeModal offer={step === "accept" || step === "move" ? shown : null} mode={step === "move" ? "move" : "accept"} today={today} onClose={back} />

      <Modal open={shown !== null && step === "confirm"} onClose={back} title="Confirm pickup">
        <form onSubmit={confirm.onSubmit}>
          <input type="hidden" name="offerId" value={shown?.id ?? ""} />
          <div className="field">
            <label htmlFor="pickup-code">Pickup code from the donor</label>
            <input type="text" id="pickup-code" name="code" className="input input--code" inputMode="numeric" pattern="[0-9]{6}" title="The 6-digit code the donor was given" maxLength={6} autoComplete="off" required />
          </div>
          <div className="field">
            <label htmlFor="people-fed">People this will feed (optional)</label>
            <input type="number" id="people-fed" name="peopleFed" min="0" className="input" />
          </div>
          <div className="dialog-actions">
            <button type="button" className="btn btn--quiet" onClick={back}>
              Cancel
            </button>
            <button type="submit" className="btn btn--solid" disabled={confirm.pending}>
              Confirm
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
