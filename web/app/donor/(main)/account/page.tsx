import type { Metadata } from "next";
import Link from "next/link";
import { DeleteAccountButton } from "@/components/shared/delete-account";
import { ChangePasswordButton } from "@/components/shared/password-forms";
import { StatusBadge } from "@/components/ui/status";
import { initials } from "@/lib/format";
import { requireRole } from "@/lib/session";
import { EditProfile, VerifyEmail } from "./account-forms";

export const metadata: Metadata = { title: "Account" };

export default async function DonorAccountPage() {
  const donor = await requireRole("donor");
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Account</h1>
          <p className="page-lede">Your details and email verification.</p>
        </div>
      </div>
      <div className="narrow stack">
        <div className="panel card">
          <div className="profile-head">
            <span className="avatar avatar--lg">{initials(donor.name)}</span>
            <div>
              <h2 className="profile-name">{donor.name}</h2>
              <StatusBadge status={donor.emailVerifiedAt ? "Verified" : "Not Verified"} />
            </div>
          </div>
          <dl className="detail-list">
            <dt>Email</dt>
            <dd>{donor.email}</dd>
            <dt>Phone</dt>
            <dd>{donor.phone || "-"}</dd>
          </dl>
          {donor.emailVerifiedAt ? null : <VerifyEmail />}
          <div className="card-foot" style={{ justifyContent: "flex-start" }}>
            <EditProfile name={donor.name} email={donor.email} phone={donor.phone ?? ""} />
            <ChangePasswordButton />
            <DeleteAccountButton />
          </div>
        </div>
        <p>
          <Link className="link" href="/donor">
            &larr; Back to Dashboard
          </Link>
        </p>
      </div>
    </>
  );
}
