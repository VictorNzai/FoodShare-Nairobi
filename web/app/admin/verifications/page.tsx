import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { charityVerifications, users } from "@/db/schema";
import { requireRole } from "@/lib/session";
import { VerificationsTable } from "./verifications-table";

export const metadata: Metadata = { title: "Charity Verification Requests" };

export default async function VerificationsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireRole("admin");
  const { status = "all" } = await searchParams;
  const rows = await db
    .select({
      id: charityVerifications.id,
      charityName: users.name,
      charityEmail: users.email,
      address: charityVerifications.address,
      contact: charityVerifications.contact,
      description: charityVerifications.description,
      status: charityVerifications.status,
      rejectionReason: charityVerifications.rejectionReason,
      submittedAt: charityVerifications.submittedAt,
    })
    .from(charityVerifications)
    .innerJoin(users, eq(users.id, charityVerifications.charityId))
    .orderBy(desc(charityVerifications.submittedAt));

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Charity Verification Requests</h1>
          <p className="page-lede">Check each charity&apos;s documents, then approve or reject.</p>
        </div>
      </div>
      <VerificationsTable rows={rows.map((r) => ({ ...r, submittedAt: r.submittedAt.toISOString() }))} initialStatus={status} />
    </>
  );
}
