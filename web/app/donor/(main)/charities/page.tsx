import type { Metadata } from "next";
import { and, asc, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { charityProfiles, users } from "@/db/schema";
import { lastPickup } from "@/db/queries/donor";
import { requireRole } from "@/lib/session";
import { todayNairobi } from "@/lib/time";
import { CharityCards } from "./charity-cards";

export const metadata: Metadata = { title: "Browse Charities" };

export default async function BrowseCharitiesPage() {
  const donor = await requireRole("donor");
  // Only verified, active charities are listed: they are the ones that can take offers
  const charities = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      reg: charityProfiles.registrationNumber,
      address: charityProfiles.address,
      area: charityProfiles.area,
      institutionType: charityProfiles.institutionType,
    })
    .from(users)
    .innerJoin(charityProfiles, eq(charityProfiles.userId, users.id))
    .where(and(eq(users.role, "charity"), eq(users.status, "active"), isNotNull(charityProfiles.verifiedAt)))
    .orderBy(asc(users.name));

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Browse Charities</h1>
          <p className="page-lede">Pick a charity and offer it food directly.</p>
        </div>
      </div>
      {charities.length ? <CharityCards charities={charities} today={todayNairobi()} last={await lastPickup(donor.id)} /> : <p className="muted">No charities found at this time.</p>}
    </>
  );
}
