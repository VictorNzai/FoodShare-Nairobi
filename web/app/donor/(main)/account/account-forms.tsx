"use client";

import { useState } from "react";
import { sendVerificationCode, verifyEmailCode } from "@/app/actions/auth";
import { updateDonorProfile } from "@/app/actions/donor";
import { Modal } from "@/components/ui/dialogs";
import { useAction, useSubmit } from "@/components/ui/form";
import { toast } from "@/components/ui/toast";

export function VerifyEmail() {
  const [sent, setSent] = useState(false);
  const send = useAction();
  const verify = useSubmit(verifyEmailCode, {
    onSuccess: ({ message }) => toast(message ?? "Email verified successfully!", "success"),
  });
  return (
    <div style={{ marginTop: "1.25rem" }}>
      <button type="button" className="btn" disabled={send.pending} onClick={() => send.run(sendVerificationCode, () => setSent(true))}>
        {sent ? "Resend Code" : "Verify Email Address"}
      </button>
      {sent ? (
        <form onSubmit={verify.onSubmit} style={{ marginTop: "1rem" }}>
          <div className="field">
            <label htmlFor="otpInput">Enter the 6-digit code we emailed you</label>
            <input
              type="text"
              id="otpInput"
              name="otp"
              className="input input--code"
              maxLength={6}
              pattern="[0-9]{6}"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="Enter OTP"
              required
            />
          </div>
          <button type="submit" className="btn btn--solid" disabled={verify.pending}>
            Submit OTP
          </button>
        </form>
      ) : null}
    </div>
  );
}

export function EditProfile({ name, email, phone }: { name: string; email: string; phone: string }) {
  const [open, setOpen] = useState(false);
  const { pending, onSubmit } = useSubmit(updateDonorProfile, {
    onSuccess: ({ message }) => {
      setOpen(false);
      toast(message ?? "Profile updated!", "success");
    },
  });
  return (
    <>
      <button type="button" className="btn btn--solid" onClick={() => setOpen(true)}>
        Edit Profile
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Edit Profile" className="dialog dialog--form">
        <form onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="editName">Full Name</label>
            <input type="text" id="editName" name="name" className="input" autoComplete="name" defaultValue={name} required maxLength={100} />
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="editEmail">Email</label>
              <input type="email" id="editEmail" name="email" className="input" autoComplete="email" defaultValue={email} required />
            </div>
            <div className="field">
              <label htmlFor="editPhone">Phone</label>
              <input type="tel" id="editPhone" name="phone" className="input" autoComplete="tel" defaultValue={phone} />
            </div>
          </div>
          <div className="dialog-actions">
            <button type="button" className="btn btn--quiet" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn--solid" disabled={pending}>
              Save Changes
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
