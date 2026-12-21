"use client";

import { useState } from "react";
import { pledgeToNeed } from "@/app/actions/donor";
import { DateField } from "@/components/ui/date-field";
import { Modal } from "@/components/ui/dialogs";
import { PillArrow } from "@/components/ui/icon";
import { useSubmit } from "@/components/ui/form";
import { toast } from "@/components/ui/toast";

export function PledgeButton({ needId, today }: { needId: number; today: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const { pending, onSubmit } = useSubmit(pledgeToNeed, {
    onSuccess: ({ message }) => {
      setOpen(false);
      toast(message ?? "Pledge submitted! Thank you for helping.", "success");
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
      <Modal open={open} onClose={() => setOpen(false)} title="Schedule a Ride!" className="dialog dialog--form">
        <form onSubmit={onSubmit}>
          <input type="hidden" name="needId" value={needId} />
          <div className="field">
            <label htmlFor="pledge-location">Pickup Location</label>
            <input type="text" id="pledge-location" name="pickupLocation" className="input" required maxLength={200} placeholder="e.g. 123 Main St, Nairobi" />
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="pledge-date">Date of Pickup</label>
              <DateField id="pledge-date" name="pickupDate" label="Date of Pickup" required min={today} />
            </div>
            <div className="field">
              <label htmlFor="pledge-phone">Contact Phone</label>
              <input type="tel" id="pledge-phone" name="contactPhone" className="input" required placeholder="e.g. 0712 345678" />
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
