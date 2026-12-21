import "server-only";
import { desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { donorOffers, foodNeedPledges, foodNeeds, users } from "@/db/schema";

const donor = alias(users, "donor");

/** The charity's own food needs, newest first, with the pledge if a donor made one */
export async function charityNeeds(charityId: number) {
  const rows = await db
    .select({
      id: foodNeeds.id,
      foodItem: foodNeeds.foodItem,
      quantity: foodNeeds.quantity,
      unit: foodNeeds.unit,
      pickupLocation: foodNeeds.pickupLocation,
      notes: foodNeeds.notes,
      urgent: foodNeeds.urgent,
      status: foodNeeds.status,
      createdAt: foodNeeds.createdAt,
      donorName: donor.name,
      pledgeLocation: foodNeedPledges.pickupLocation,
      pledgeDate: foodNeedPledges.pickupDate,
      pledgePhone: foodNeedPledges.contactPhone,
      pledgeNotes: foodNeedPledges.notes,
    })
    .from(foodNeeds)
    .leftJoin(foodNeedPledges, eq(foodNeedPledges.foodNeedId, foodNeeds.id))
    .leftJoin(donor, eq(donor.id, foodNeedPledges.donorId))
    .where(eq(foodNeeds.charityId, charityId))
    .orderBy(desc(foodNeeds.createdAt), desc(foodNeeds.id));
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}
export type CharityNeed = Awaited<ReturnType<typeof charityNeeds>>[number];

/** Offers donors made to this charity, newest first */
export async function charityOffers(charityId: number) {
  const rows = await db
    .select({
      id: donorOffers.id,
      donorName: donor.name,
      donorPhone: donor.phone,
      foodType: donorOffers.foodType,
      description: donorOffers.description,
      quantity: donorOffers.quantity,
      unit: donorOffers.unit,
      expiry: donorOffers.expiry,
      pickupAddress: donorOffers.pickupAddress,
      notes: donorOffers.notes,
      status: donorOffers.status,
      pickupAt: donorOffers.pickupAt,
      peopleFed: donorOffers.peopleFed,
      createdAt: donorOffers.createdAt,
    })
    .from(donorOffers)
    .innerJoin(donor, eq(donor.id, donorOffers.donorId))
    .where(eq(donorOffers.charityId, charityId))
    .orderBy(desc(donorOffers.createdAt), desc(donorOffers.id));
  return rows.map((o) => {
    // The donor's address and phone are shared only once the charity accepts
    const accepted = o.status === "Scheduled" || o.status === "Completed";
    return {
      ...o,
      pickupAddress: accepted ? o.pickupAddress : null,
      donorPhone: accepted ? o.donorPhone : null,
      pickupAt: o.pickupAt?.toISOString() ?? null,
      createdAt: o.createdAt.toISOString(),
    };
  });
}
export type CharityOffer = Awaited<ReturnType<typeof charityOffers>>[number];
