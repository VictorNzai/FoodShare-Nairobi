import type { Metadata } from "next";
import { charityOffers, openDonations } from "@/db/queries/charity";
import { requireRole } from "@/lib/session";
import { todayNairobi } from "@/lib/time";
import { OffersTable } from "./offers-table";
import { OpenDonations } from "./open-donations";

export const metadata: Metadata = { title: "Donor Offers" };

export default async function DonorOffersPage() {
  const charity = await requireRole("charity");
  const [offers, open] = await Promise.all([charityOffers(charity.id), openDonations()]);
  const today = todayNairobi();
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Donor Offers</h1>
          <p className="page-lede">Food any charity can claim, and food offered to you.</p>
        </div>
      </div>
      <div className="stack">
        <OpenDonations donations={open} verified={Boolean(charity.charityVerifiedAt)} today={today} />
        <OffersTable offers={offers} today={today} />
      </div>
    </>
  );
}
