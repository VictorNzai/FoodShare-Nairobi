"use client";

import { useState } from "react";
import { deleteOwnAccount } from "@/app/actions/shared";
import { Modal } from "@/components/ui/dialogs";
import { useSubmit } from "@/components/ui/form";

/** "Delete Account": asks for the password, then removes the account */
export function DeleteAccountButton() {
  const [open, setOpen] = useState(false);
  const { pending, onSubmit } = useSubmit(deleteOwnAccount);
  return (
    <>
      <button type="button" className="btn btn--danger" onClick={() => setOpen(true)}>
        Delete Account
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Delete Account">
        <form method="post" onSubmit={onSubmit}>
          <p style={{ marginBottom: "1rem" }}>This deletes your account and personal details, and cancels your open donations, pledges and pickups. Completed donations stay in the records without your name. It cannot be undone.</p>
          <div className="field">
            <label htmlFor="delete-password">Enter your password to confirm</label>
            <input type="password" id="delete-password" name="password" className="input" autoComplete="current-password" required />
          </div>
          <div className="dialog-actions">
            <button type="button" className="btn btn--quiet" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn--danger" disabled={pending}>
              Delete Account
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
