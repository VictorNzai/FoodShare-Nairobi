import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { charityProfiles, charityVerifications } from "@/db/schema";
import { DeleteAccountButton } from "@/components/shared/delete-account";
import { ChangePasswordButton } from "@/components/shared/password-forms";
import { StatusBadge } from "@/components/ui/status";
import { initials } from "@/lib/format";
import { requireRole } from "@/lib/session";
import { formatDay } from "@/lib/time";
import { EditCharityProfile, VerifyCharity } from "./profile-forms";

export const metadata: Metadata = { title: "Profile" };

export default async function CharityProfilePage() {
  const charity = await requireRole("charity");
  const [[profile], [latest]] = await Promise.all([
    db.select().from(charityProfiles).where(eq(charityProfiles.userId, charity.id)),
    db
      .select({ status: charityVerifications.status, submittedAt: charityVerifications.submittedAt, reason: charityVerifications.rejectionReason })
      .from(charityVerifications)
      .where(eq(charityVerifications.charityId, charity.id))
      .orderBy(desc(charityVerifications.id))
      .limit(1),
  ]);
  const verified = Boolean(charity.charityVerifiedAt);
  const status = verified ? "Verified" : latest?.status === "pending" ? "Verification Pending" : latest?.status === "rejected" ? "Rejected" : "Not Verified";

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Profile</h1>
          <p className="page-lede">Your organization&apos;s details and verification.</p>
        </div>
      </div>
      <div className="narrow stack">
        <div className="panel card">
          <div className="profile-head">
            <span className="avatar avatar--lg">{initials(charity.name)}</span>
            <div>
              <h2 className="profile-name">{charity.name}</h2>
              <StatusBadge status={status} />
            </div>
          </div>
          <dl className="detail-list">
            <dt>Email</dt>
            <dd>{charity.email}</dd>
            <dt>Phone</dt>
            <dd>{charity.phone || "-"}</dd>
            <dt>Registration No.</dt>
            <dd>{profile?.registrationNumber}</dd>
            <dt>Institution Type</dt>
            <dd>{profile?.institutionType}</dd>
            <dt>Address</dt>
            <dd>{profile?.address || "-"}</dd>
            <dt>Area</dt>
            <dd>{profile?.area || "Not set. Add it to hear about food near you."}</dd>
            <dt>Contact</dt>
            <dd>{profile?.contact || "-"}</dd>
            <dt>Description</dt>
            <dd>{profile?.description || "-"}</dd>
          </dl>
          {latest?.status === "pending" && !verified ? (
            <p className="muted" style={{ marginTop: "1rem" }}>
              Documents submitted {formatDay(latest.submittedAt)}. An admin will review them soon.
            </p>
          ) : null}
          {latest?.status === "rejected" && !verified ? (
            <p className="muted" style={{ marginTop: "1rem" }}>
              Your last verification was rejected{latest.reason ? `: ${latest.reason}` : "."} Submit new documents, or{" "}
              <Link className="link" href="/charity/feedback">
                appeal the decision
              </Link>
              .
            </p>
          ) : null}
          <div className="card-foot" style={{ justifyContent: "flex-start" }}>
            <EditCharityProfile name={charity.name} phone={charity.phone ?? ""} area={profile?.area ?? ""} address={profile?.address ?? ""} contact={profile?.contact ?? ""} description={profile?.description ?? ""} />
            {!verified && latest?.status !== "pending" ? <VerifyCharity address={profile?.address ?? ""} contact={profile?.contact ?? ""} description={profile?.description ?? ""} /> : null}
            <ChangePasswordButton />
            <DeleteAccountButton />
          </div>
        </div>
        <p>
          <Link className="link" href="/charity">
            &larr; Back to Dashboard
          </Link>
        </p>
      </div>
    </>
  );
}
