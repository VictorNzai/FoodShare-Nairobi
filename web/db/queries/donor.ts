import "server-only";
import { and, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { donorOffers, foodDonations, users } from "@/db/schema";
import { notify, LINKS } from "@/lib/notify";
import { todayNairobi } from "@/lib/time";

const charity = alias(users, "charity");

/** One row of a donor's activity: an offer to a charity or a general donation */
export type DonorActivity = {
  key: string;
  type: "offer" | "donation";
  id: number;
  charityName: string | null;
  charityId: number | null;
  foodType: string;
  description: string;
  quantity: number;
  unit: string;
  expiry: string;
  pickupAddress: string;
  notes: string | null;
  status: string;
  createdAt: string;
  pickupAt: string | null;
  pickupCode: string | null;
  peopleFed: number | null;
  completedAt: string | null;
};

/** Everything a donor has offered or donated, newest first. */
export async function donorActivity(donorId: number): Promise<DonorActivity[]> {
  const [offers, donations] = await Promise.all([
    db
      .select({
        id: donorOffers.id,
        charityId: donorOffers.charityId,
        charityName: charity.name,
        foodType: donorOffers.foodType,
        description: donorOffers.description,
        quantity: donorOffers.quantity,
        unit: donorOffers.unit,
        expiry: donorOffers.expiry,
        pickupAddress: donorOffers.pickupAddress,
        notes: donorOffers.notes,
        status: donorOffers.status,
        createdAt: donorOffers.createdAt,
        pickupAt: donorOffers.pickupAt,
        pickupCode: donorOffers.pickupCode,
        peopleFed: donorOffers.peopleFed,
        completedAt: donorOffers.completedAt,
      })
      .from(donorOffers)
      .innerJoin(charity, eq(charity.id, donorOffers.charityId))
      .where(eq(donorOffers.donorId, donorId)),
    db
      .select({
        id: foodDonations.id,
        charityId: foodDonations.charityId,
        charityName: charity.name,
        foodType: foodDonations.category,
        description: foodDonations.description,
        quantity: foodDonations.quantity,
        unit: foodDonations.unit,
        expiry: foodDonations.expiry,
        pickupAddress: foodDonations.pickupAddress,
        notes: foodDonations.notes,
        status: foodDonations.status,
        createdAt: foodDonations.createdAt,
      })
      .from(foodDonations)
      .leftJoin(charity, eq(charity.id, foodDonations.charityId))
      .where(eq(foodDonations.donorId, donorId)),
  ]);
  return [
    ...offers.map((o) => ({
      ...o,
      key: `offer-${o.id}`,
      type: "offer" as const,
      createdAt: o.createdAt.toISOString(),
      pickupAt: o.pickupAt?.toISOString() ?? null,
      // The code is only useful while the pickup is due
      pickupCode: o.status === "Scheduled" ? o.pickupCode : null,
      completedAt: o.completedAt?.toISOString() ?? null,
    })),
    ...donations.map((d) => ({
      ...d,
      key: `donation-${d.id}`,
      type: "donation" as const,
      createdAt: d.createdAt.toISOString(),
      pickupAt: null,
      pickupCode: null,
      peopleFed: null,
      completedAt: null,
    })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

const NOT_GIVEN = ["Denied", "Cancelled"];
const ACTIVE = ["Pending", "Scheduled", "Picked Up"];

/** Totals for the dashboard and the certificate */
export function donorImpact(activity: DonorActivity[]) {
  const pickups = activity.filter((a) => a.type === "offer" && a.status === "Completed");
  return {
    active: activity.filter((a) => ACTIVE.includes(a.status)).length,
    // Offers a charity turned down, and cancelled donations, were not given
    totalDonated: activity.filter((a) => !NOT_GIVEN.includes(a.status)).reduce((sum, a) => sum + a.quantity, 0),
    pickups: pickups.length,
    charitiesHelped: new Set(pickups.map((p) => p.charityId)).size,
    peopleFed: pickups.reduce((sum, p) => sum + (p.peopleFed ?? 0), 0),
  };
}

/**
 * Warn a donor once about each pending offer that expires within two days.
 * ponytail: runs when the donor opens the app, not on a schedule; add a daily
 * cron if warnings must reach donors who are not signed in.
 */
export async function addExpiryWarnings(donorId: number) {
  const soon = sql`(${todayNairobi()}::date + 2)`;
  const warned = await db
    .update(donorOffers)
    .set({ expiryNotifiedAt: new Date() })
    .where(
      and(
        eq(donorOffers.donorId, donorId),
        eq(donorOffers.status, "Pending"),
        isNull(donorOffers.expiryNotifiedAt),
        lte(donorOffers.expiry, soon),
      ),
    )
    .returning({ id: donorOffers.id, foodType: donorOffers.foodType, charityId: donorOffers.charityId });
  if (!warned.length) return;
  const names = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(inArray(users.id, [...new Set(warned.map((w) => w.charityId))]));
  const nameOf = new Map(names.map((n) => [n.id, n.name]));
  for (const offer of warned) {
    await notify(
      donorId,
      `Your ${offer.foodType} offer to ${nameOf.get(offer.charityId)} is about to expire and has not been accepted yet.`,
      LINKS.donorDonations,
    );
  }
}

