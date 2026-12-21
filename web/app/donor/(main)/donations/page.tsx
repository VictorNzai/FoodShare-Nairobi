import type { Metadata } from "next";
import { donorActivity } from "@/db/queries/donor";
import { DonationsTable } from "@/components/donor/donations-table";
import { requireRole } from "@/lib/session";
import { DONATION_STATUSES } from "@/lib/validation";

export const metadata: Metadata = { title: "All Donations" };

export default async function DonationsPage() {
  const donor = await requireRole("donor");
  const activity = await donorActivity(donor.id);
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">All Donations</h1>
          <p className="page-lede">Every offer and donation you have made.</p>
        </div>
      </div>
      <DonationsTable title="All Donations" rows={activity} statuses={[...DONATION_STATUSES, "Completed", "Denied"]} />
    </>
  );
}
