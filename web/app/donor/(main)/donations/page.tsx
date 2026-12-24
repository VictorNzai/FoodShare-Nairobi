import type { Metadata } from "next";
import { donorActivity, donorPledges, donorRecurring } from "@/db/queries/donor";
import { DonationsTable } from "@/components/donor/donations-table";
import { PledgesTable, RecurringTable } from "@/components/donor/pledges-table";
import { requireRole } from "@/lib/session";
import { todayNairobi } from "@/lib/time";
import { OFFER_STATUSES } from "@/lib/validation";

export const metadata: Metadata = { title: "All Donations" };

export default async function DonationsPage() {
  const donor = await requireRole("donor");
  const [activity, pledges, recurring] = await Promise.all([donorActivity(donor.id), donorPledges(donor.id), donorRecurring(donor.id)]);
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">All Donations</h1>
          <p className="page-lede">Every offer, pledge and repeat donation you have made.</p>
        </div>
      </div>
      <div className="stack">
        <RecurringTable rows={recurring} />
        <DonationsTable title="All Donations" rows={activity} statuses={[...OFFER_STATUSES]} today={todayNairobi()} />
        <PledgesTable rows={pledges} />
      </div>
    </>
  );
}
