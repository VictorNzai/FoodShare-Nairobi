"use client";

import { acceptOffer, reschedulePickup } from "@/app/actions/charity";
import { Modal } from "@/components/ui/dialogs";
import { useSubmit } from "@/components/ui/form";
import { formatDay } from "@/lib/time";

/** Choose a pickup time: to accept an offer, claim an open donation, or move a pickup */
export function PickupTimeModal({ offer, mode, today, onClose }: { offer: { id: number; expiry: string } | null; mode: "accept" | "move"; today: string; onClose: () => void }) {
  const { pending, onSubmit } = useSubmit(mode === "accept" ? acceptOffer : reschedulePickup, { onSuccess: onClose });
  return (
    <Modal open={offer !== null} onClose={onClose} title={mode === "accept" ? "When will you collect it?" : "Move the pickup"}>
      <form onSubmit={onSubmit}>
        <input type="hidden" name="offerId" value={offer?.id ?? ""} />
        <div className="field">
          <label htmlFor="pickup-at">Pickup date and time</label>
          <input type="datetime-local" id="pickup-at" name="pickupAt" className="input" min={`${today}T00:00`} max={offer ? `${offer.expiry}T23:59` : undefined} required />
        </div>
        <p className="muted">
          {offer ? `The food expires on ${formatDay(offer.expiry)}. ` : ""}
          {mode === "accept" ? "The donor is told the time and given a pickup code to hand over when you collect." : "The donor is told the new time. Their pickup code stays the same."}
        </p>
        <div className="dialog-actions">
          <button type="button" className="btn btn--quiet" onClick={onClose}>
            Back
          </button>
          <button type="submit" className="btn btn--solid" disabled={pending}>
            {mode === "accept" ? "Accept Offer" : "Move Pickup"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
