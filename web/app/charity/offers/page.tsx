import type { Metadata } from "next";
import { charityOffers } from "@/db/queries/charity";
import { requireRole } from "@/lib/session";
import { todayNairobi } from "@/lib/time";
import { OffersTable } from "./offers-table";

export const metadata: Metadata = { title: "Donor Offers" };

export default async function DonorOffersPage() {
  const charity = await requireRole("charity");
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Donor Offers</h1>
          <p className="page-lede">Food that donors have offered to your charity.</p>
        </div>
      </div>
      <OffersTable offers={await charityOffers(charity.id)} today={todayNairobi()} />
    </>
  );
}
