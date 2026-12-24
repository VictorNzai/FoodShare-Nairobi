import "server-only";
import { and, asc, desc, eq, gte, isNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { donorOffers, foodNeedPledges, foodNeeds, users } from "@/db/schema";
import { todayNairobi } from "@/lib/time";

const donor = alias(users, "donor");

/** The charity's own food needs, newest first, each with the pledges donors made */
export async function charityNeeds(charityId: number) {
  const [needs, pledges] = await Promise.all([
    db.select().from(foodNeeds).where(eq(foodNeeds.charityId, charityId)).orderBy(desc(foodNeeds.createdAt), desc(foodNeeds.id)),
    db
      .select({
        id: foodNeedPledges.id,
        needId: foodNeedPledges.foodNeedId,
        donorId: foodNeedPledges.donorId,
        donorName: donor.name,
        quantity: foodNeedPledges.quantity,
        location: foodNeedPledges.pickupLocation,
        date: foodNeedPledges.pickupDate,
        phone: foodNeedPledges.contactPhone,
        notes: foodNeedPledges.notes,
        receivedAt: foodNeedPledges.receivedAt,
      })
      .from(foodNeedPledges)
      .innerJoin(foodNeeds, eq(foodNeeds.id, foodNeedPledges.foodNeedId))
      .innerJoin(donor, eq(donor.id, foodNeedPledges.donorId))
      .where(eq(foodNeeds.charityId, charityId))
      .orderBy(asc(foodNeedPledges.id)),
  ]);
  return needs.map((n) => {
    const mine = pledges.filter((p) => p.needId === n.id).map((p) => ({ ...p, receivedAt: p.receivedAt?.toISOString() ?? null }));
    return {
      id: n.id,
      foodItem: n.foodItem,
      quantity: n.quantity,
      pledged: Math.round(mine.reduce((sum, p) => sum + p.quantity, 0) * 100) / 100,
      unit: n.unit,
      pickupLocation: n.pickupLocation,
      area: n.area,
      notes: n.notes,
      urgent: n.urgent,
      status: n.status,
      createdAt: n.createdAt.toISOString(),
      pledges: mine,
    };
  });
}
export type CharityNeed = Awaited<ReturnType<typeof charityNeeds>>[number];

/** Offers donors made to this charity and open donations it claimed, newest first */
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
      area: donorOffers.area,
      notes: donorOffers.notes,
      status: donorOffers.status,
      open: donorOffers.open,
      pickupAt: donorOffers.pickupAt,
      peopleFed: donorOffers.peopleFed,
      createdAt: donorOffers.createdAt,
      donorId: donorOffers.donorId,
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

/** Donations any verified charity can claim, soonest to expire first. The address is left out until then. */
export function openDonations() {
  return db
    .select({
      id: donorOffers.id,
      donorName: donor.name,
      foodType: donorOffers.foodType,
      description: donorOffers.description,
      quantity: donorOffers.quantity,
      unit: donorOffers.unit,
      expiry: donorOffers.expiry,
      area: donorOffers.area,
      notes: donorOffers.notes,
    })
    .from(donorOffers)
    .innerJoin(donor, eq(donor.id, donorOffers.donorId))
    .where(and(eq(donorOffers.open, true), eq(donorOffers.status, "Pending"), isNull(donorOffers.charityId), gte(donorOffers.expiry, todayNairobi()), eq(donor.status, "active")))
    .orderBy(asc(donorOffers.expiry), asc(donorOffers.id));
}
export type OpenDonation = Awaited<ReturnType<typeof openDonations>>[number];
