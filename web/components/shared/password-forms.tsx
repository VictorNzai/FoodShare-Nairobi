"use client";

import { useState } from "react";
import { changePassword, replaceAccessKey } from "@/app/actions/auth";
import { Modal } from "@/components/ui/dialogs";
import { useSubmit } from "@/components/ui/form";
import type { ActionResult } from "@/lib/action";

function CurrentPassword({ id }: { id: string }) {
  return (
    <div className="field">
      <label htmlFor={id}>Current Password</label>
      <input type="password" id={id} name="currentPassword" className="input" autoComplete="current-password" required />
    </div>
  );
}

export function ChangePasswordButton() {
  const [open, setOpen] = useState(false);
  const { pending, onSubmit } = useSubmit(changePassword, { onSuccess: () => setOpen(false) });
  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)}>
        Change Password
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Change Password">
        <form method="post" onSubmit={onSubmit}>
          <CurrentPassword id="cp-current" />
          <div className="field">
            <label htmlFor="cp-new">New Password (8 characters or more)</label>
            <input type="password" id="cp-new" name="password" className="input" autoComplete="new-password" minLength={8} maxLength={72} required />
          </div>
          <div className="field">
            <label htmlFor="cp-confirm">Confirm New Password</label>
            <input type="password" id="cp-confirm" name="confirmPassword" className="input" autoComplete="new-password" minLength={8} maxLength={72} required />
          </div>
          <div className="dialog-actions">
            <button type="button" className="btn btn--quiet" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn--solid" disabled={pending}>
              Change Password
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}

export function NewAccessKeyButton() {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState<string | null>(null);
  const { pending, onSubmit } = useSubmit(replaceAccessKey, { onSuccess: (result: ActionResult & { accessKey?: string }) => setKey(result.accessKey ?? null) });
  const close = () => {
    setOpen(false);
    setKey(null);
  };
  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)}>
        New Access Key
      </button>
      <Modal open={open} onClose={close} title="New Access Key">
        {key ? (
          <>
            <p style={{ marginBottom: "1rem" }}>Save this key now. It is shown only once, and you need it the next time you log in.</p>
            <code className="input input--code" style={{ display: "block", userSelect: "all" }}>
              {key}
            </code>
            <div className="dialog-actions">
              <button type="button" className="btn btn--solid" onClick={close}>
                I have saved it
              </button>
            </div>
          </>
        ) : (
          <form method="post" onSubmit={onSubmit}>
            <p className="muted" style={{ marginBottom: "1rem" }}>
              Your old key stops working at once.
            </p>
            <CurrentPassword id="key-current" />
            <div className="dialog-actions">
              <button type="button" className="btn btn--quiet" onClick={close}>
                Cancel
              </button>
              <button type="submit" className="btn btn--solid" disabled={pending}>
                Create New Key
              </button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
