import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { donorOffers, foodNeedPledges, foodNeeds, recurringDonations, users } from "@/db/schema";
import { totalKg, otherTotals } from "@/lib/format";

const charity = alias(users, "charity");

/** Everything a donor has offered, to one charity or to all, newest first. */
export async function donorActivity(donorId: number) {
  const rows = await db
    .select({
      id: donorOffers.id,
      open: donorOffers.open,
      charityId: donorOffers.charityId,
      charityName: charity.name,
      charityPhone: charity.phone,
      foodType: donorOffers.foodType,
      description: donorOffers.description,
      quantity: donorOffers.quantity,
      unit: donorOffers.unit,
      expiry: donorOffers.expiry,
      pickupAddress: donorOffers.pickupAddress,
      area: donorOffers.area,
      notes: donorOffers.notes,
      status: donorOffers.status,
      createdAt: donorOffers.createdAt,
      pickupAt: donorOffers.pickupAt,
      pickupCode: donorOffers.pickupCode,
      peopleFed: donorOffers.peopleFed,
      completedAt: donorOffers.completedAt,
    })
    .from(donorOffers)
    .leftJoin(charity, eq(charity.id, donorOffers.charityId))
    .where(eq(donorOffers.donorId, donorId))
    .orderBy(desc(donorOffers.createdAt), desc(donorOffers.id));
  return rows.map((o) => ({
    ...o,
    createdAt: o.createdAt.toISOString(),
    pickupAt: o.pickupAt?.toISOString() ?? null,
    // The code is only useful while the pickup is due
    pickupCode: o.status === "Scheduled" ? o.pickupCode : null,
    completedAt: o.completedAt?.toISOString() ?? null,
  }));
}
export type DonorActivity = Awaited<ReturnType<typeof donorActivity>>[number];

/** The donor's pledges to charities' food needs, newest first */
export async function donorPledges(donorId: number) {
  const rows = await db
    .select({
      id: foodNeedPledges.id,
      needId: foodNeeds.id,
      charityId: foodNeeds.charityId,
      charityName: charity.name,
      charityPhone: charity.phone,
      foodItem: foodNeeds.foodItem,
      quantity: foodNeedPledges.quantity,
      unit: foodNeeds.unit,
      deliverTo: foodNeeds.pickupLocation,
      pickupDate: foodNeedPledges.pickupDate,
      receivedAt: foodNeedPledges.receivedAt,
      createdAt: foodNeedPledges.createdAt,
    })
    .from(foodNeedPledges)
    .innerJoin(foodNeeds, eq(foodNeeds.id, foodNeedPledges.foodNeedId))
    .innerJoin(charity, eq(charity.id, foodNeeds.charityId))
    .where(eq(foodNeedPledges.donorId, donorId))
    .orderBy(desc(foodNeedPledges.id));
  return rows.map((p) => ({ ...p, receivedAt: p.receivedAt?.toISOString() ?? null, createdAt: p.createdAt.toISOString() }));
}
export type DonorPledge = Awaited<ReturnType<typeof donorPledges>>[number];

export function donorRecurring(donorId: number) {
  return db
    .select({
      id: recurringDonations.id,
      charityName: charity.name,
      foodType: recurringDonations.foodType,
      description: recurringDonations.description,
      quantity: recurringDonations.quantity,
      unit: recurringDonations.unit,
      weekdays: recurringDonations.weekdays,
    })
    .from(recurringDonations)
    .leftJoin(charity, eq(charity.id, recurringDonations.charityId))
    .where(eq(recurringDonations.donorId, donorId))
    .orderBy(asc(recurringDonations.id));
}
export type DonorRecurring = Awaited<ReturnType<typeof donorRecurring>>[number];

/** Totals for the dashboard and the certificate. Only food a charity confirmed receiving counts as given. */
export function donorImpact(activity: DonorActivity[], pledges: DonorPledge[]) {
  const pickups = activity.filter((a) => a.status === "Completed");
  const received = pledges.filter((p) => p.receivedAt);
  const given = [...pickups, ...received];
  return {
    active: activity.filter((a) => a.status === "Pending" || a.status === "Scheduled").length + pledges.length - received.length,
    kg: totalKg(given),
    other: otherTotals(given),
    collected: given.length,
    charitiesHelped: new Set(given.map((g) => g.charityId)).size,
    peopleFed: pickups.reduce((sum, p) => sum + (p.peopleFed ?? 0), 0),
  };
}

/** The address and area of the donor's newest offer, to fill in the next one */
export async function lastPickup(donorId: number) {
  const [last] = await db.select({ address: donorOffers.pickupAddress, area: donorOffers.area }).from(donorOffers).where(eq(donorOffers.donorId, donorId)).orderBy(desc(donorOffers.id)).limit(1);
  return { address: last?.address ?? "", area: last?.area ?? "" };
}
