import type { Metadata } from "next";
import { ChangePasswordButton, NewAccessKeyButton } from "@/components/shared/password-forms";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Account" };

export default async function AdminAccountPage() {
  const admin = await requireRole("admin");
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Account</h1>
          <p className="page-lede">Your password and access key.</p>
        </div>
      </div>
      <div className="narrow panel card">
        <dl className="detail-list">
          <dt>Name</dt>
          <dd>{admin.name}</dd>
          <dt>Email</dt>
          <dd>{admin.email}</dd>
        </dl>
        <div className="card-foot" style={{ justifyContent: "flex-start" }}>
          <ChangePasswordButton />
          <NewAccessKeyButton />
        </div>
      </div>
    </>
  );
}
