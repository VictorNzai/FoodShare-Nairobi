"use client";

import { useState } from "react";
import { resolvePickup } from "@/app/actions/admin";
import { Modal } from "@/components/ui/dialogs";
import { useSubmit } from "@/components/ui/form";

export function ResolveButton({ offerId }: { offerId: number }) {
  const [open, setOpen] = useState(false);
  const { pending, onSubmit } = useSubmit(resolvePickup, { onSuccess: () => setOpen(false) });
  const field = `resolve-${offerId}`;
  return (
    <>
      <button type="button" className="btn btn--solid" onClick={() => setOpen(true)}>
        Resolve
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Resolve pickup #${offerId}`}>
        <form onSubmit={onSubmit}>
          <input type="hidden" name="offerId" value={offerId} />
          <p className="muted" style={{ marginBottom: "1rem" }}>
            Check with the donor and the charity first. Both are told the result.
          </p>
          <div className="field">
            <label htmlFor={`${field}-outcome`}>What happened?</label>
            <select id={`${field}-outcome`} name="outcome" className="input">
              <option value="Completed">The food was collected</option>
              <option value="Cancelled">The food was not collected</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor={`${field}-fed`}>People fed (optional)</label>
            <input type="number" id={`${field}-fed`} name="peopleFed" min="0" className="input" />
          </div>
          <div className="dialog-actions">
            <button type="button" className="btn btn--quiet" onClick={() => setOpen(false)}>
              Back
            </button>
            <button type="submit" className="btn btn--solid" disabled={pending}>
              Save
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
