import type { Metadata } from "next";
import Link from "next/link";
import { lastPickup } from "@/db/queries/donor";
import { requireRole } from "@/lib/session";
import { todayNairobi } from "@/lib/time";
import { DonationForm } from "./donation-form";

export const metadata: Metadata = { title: "Make a Donation" };

export default async function MakeDonationPage() {
  const donor = await requireRole("donor");
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Make a Food Donation</h1>
          <p className="page-lede">
            Every verified charity sees this, and the first to claim it collects it. To give to a particular charity, choose it on{" "}
            <Link className="link" href="/donor/charities">
              Browse Charities
            </Link>
            .
          </p>
        </div>
      </div>
      <div className="narrow">
        <DonationForm today={todayNairobi()} last={await lastPickup(donor.id)} />
        <p style={{ marginTop: "1.5rem" }}>
          <Link className="link" href="/donor">
            &larr; Back to Dashboard
          </Link>
        </p>
      </div>
    </>
  );
}
