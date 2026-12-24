"use client";

import { useState } from "react";
import { submitVerification, updateCharityProfile } from "@/app/actions/charity";
import { AreaField } from "@/components/ui/area";
import { Modal } from "@/components/ui/dialogs";
import { useSubmit } from "@/components/ui/form";

type Details = { address: string; contact: string; description: string };

function DetailFields({ address, contact, description, prefix }: Details & { prefix: string }) {
  return (
    <>
      <div className="field-row">
        <div className="field">
          <label htmlFor={`${prefix}-address`}>{prefix === "verify" ? "Organization Address" : "Address"}</label>
          <input type="text" id={`${prefix}-address`} name="address" className="input" defaultValue={address} required maxLength={200} />
        </div>
        <div className="field">
          <label htmlFor={`${prefix}-contact`}>Contact Phone/Email</label>
          <input type="text" id={`${prefix}-contact`} name="contact" className="input" defaultValue={contact} required maxLength={200} />
        </div>
      </div>
      <div className="field">
        <label htmlFor={`${prefix}-description`}>{prefix === "verify" ? "Organization Description" : "Description"}</label>
        <textarea id={`${prefix}-description`} name="description" className="input" defaultValue={description} required maxLength={2000} />
      </div>
    </>
  );
}

export function EditCharityProfile({ name, phone, area, ...details }: Details & { name: string; phone: string; area: string }) {
  const [open, setOpen] = useState(false);
  const { pending, onSubmit } = useSubmit(updateCharityProfile, {
    onSuccess: () => {
      setOpen(false);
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
            <label htmlFor="edit-name">Organization Name</label>
            <input type="text" id="edit-name" name="name" className="input" autoComplete="organization" defaultValue={name} required maxLength={150} />
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="edit-phone">Phone (donors call this about pickups)</label>
              <input type="tel" id="edit-phone" name="phone" className="input" autoComplete="tel" defaultValue={phone} required />
            </div>
            <AreaField id="edit-area" defaultValue={area} />
          </div>
          <DetailFields prefix="edit" {...details} />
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

export function VerifyCharity(details: Details) {
  const [open, setOpen] = useState(false);
  const { pending, onSubmit } = useSubmit(submitVerification, {
    onSuccess: () => {
      setOpen(false);
    },
  });
  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)}>
        Verify Account
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Verify Account" className="dialog dialog--form">
        <form onSubmit={onSubmit}>
          <p className="muted" style={{ marginBottom: "1rem" }}>
            PDF, PNG or JPEG, up to 2 MB each. Only admins can see these documents.
          </p>
          <div className="field">
            <label htmlFor="taxDoc">Upload Tax Compliance Certificate</label>
            <input type="file" id="taxDoc" name="taxDoc" className="input" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" required />
          </div>
          <div className="field">
            <label htmlFor="incorporationDoc">Upload Certificate of Incorporation</label>
            <input type="file" id="incorporationDoc" name="incorporationDoc" className="input" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" required />
          </div>
          <DetailFields prefix="verify" {...details} />
          <div className="dialog-actions">
            <button type="button" className="btn btn--quiet" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn--solid" disabled={pending}>
              Submit Verification
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
