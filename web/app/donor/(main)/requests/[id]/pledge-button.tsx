"use client";

import { useState } from "react";
import { pledgeToNeed } from "@/app/actions/donor";
import { DateField } from "@/components/ui/date-field";
import { Modal } from "@/components/ui/dialogs";
import { PillArrow } from "@/components/ui/icon";
import { useSubmit } from "@/components/ui/form";

export function PledgeButton({ needId, remaining, unit, today, phone, from }: { needId: number; remaining: number; unit: string; today: string; phone: string; from: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const { pending, onSubmit } = useSubmit(pledgeToNeed, {
    onSuccess: () => {
      setOpen(false);
    },
    onError: setError,
  });
  return (
    <>
      <button
        type="button"
        className="pill pill--solid"
        onClick={() => {
          setError("");
          setOpen(true);
        }}
      >
        Pledge to Fulfill
        <PillArrow />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Pledge Food" className="dialog dialog--form">
        <form onSubmit={onSubmit}>
          <input type="hidden" name="needId" value={needId} />
          <div className="field">
            <label htmlFor="pledge-quantity">How much can you bring? ({unit})</label>
            <input type="number" id="pledge-quantity" name="quantity" min="0.01" max={remaining} step="any" className="input" required defaultValue={remaining} />
            <span className="cell-sub">You bring it to the charity. A part is fine: other donors can cover the rest.</span>
          </div>
          <div className="field">
            <label htmlFor="pledge-location">Where are you coming from?</label>
            <input type="text" id="pledge-location" name="pickupLocation" className="input" required maxLength={200} defaultValue={from} placeholder="e.g. 123 Main St, Nairobi" />
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="pledge-date">Delivery Date</label>
              <DateField id="pledge-date" name="pickupDate" label="Delivery Date" required min={today} />
            </div>
            <div className="field">
              <label htmlFor="pledge-phone">Contact Phone</label>
              <input type="tel" id="pledge-phone" name="contactPhone" className="input" required defaultValue={phone} placeholder="e.g. 0712 345678" />
            </div>
          </div>
          <div className="field">
            <label htmlFor="pledge-notes">Additional Notes (optional)</label>
            <textarea id="pledge-notes" name="notes" className="input" rows={2} maxLength={1000} placeholder="Any special instructions..." />
          </div>
          <div className={`alert${error ? " alert--error" : ""}`} role="alert">
            {error}
          </div>
          <div className="dialog-actions">
            <button type="button" className="btn btn--quiet" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn--solid" disabled={pending}>
              Submit Pledge
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
