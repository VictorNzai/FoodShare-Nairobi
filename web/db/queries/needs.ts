import "server-only";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db, type Tx } from "@/db";
import { donorOffers, foodNeedPledges, foodNeeds, users } from "@/db/schema";

const pledged = sql<number>`(SELECT coalesce(sum(p.quantity), 0) FROM food_need_pledges p WHERE p.food_need_id = ${foodNeeds.id})`;

const columns = {
  id: foodNeeds.id,
  charityId: foodNeeds.charityId,
  orgName: users.name,
  foodItem: foodNeeds.foodItem,
  quantity: foodNeeds.quantity,
  // What no donor has pledged yet
  remaining: sql<number>`greatest(${foodNeeds.quantity} - ${pledged}, 0)`.mapWith(Number),
  unit: foodNeeds.unit,
  pickupLocation: foodNeeds.pickupLocation,
  area: foodNeeds.area,
  notes: foodNeeds.notes,
  urgent: foodNeeds.urgent,
  status: foodNeeds.status,
  createdAt: foodNeeds.createdAt,
};

/** Needs still waiting for donors, urgent first, then newest. Banned charities' needs are hidden. */
export function openNeeds() {
  return db
    .select(columns)
    .from(foodNeeds)
    .innerJoin(users, eq(users.id, foodNeeds.charityId))
    .where(and(eq(foodNeeds.status, "Pending"), eq(users.status, "active")))
    .orderBy(desc(foodNeeds.urgent), desc(foodNeeds.createdAt), desc(foodNeeds.id));
}

export async function needById(id: number) {
  const [need] = await db.select(columns).from(foodNeeds).innerJoin(users, eq(users.id, foodNeeds.charityId)).where(eq(foodNeeds.id, id));
  return need ?? null;
}

export type Need = Awaited<ReturnType<typeof openNeeds>>[number];

/** Lock a need and add up its pledges. Every pledge change goes through this, so two at once cannot over-pledge. */
export async function lockNeed(tx: Tx, needId: number) {
  const [need] = await tx.select().from(foodNeeds).where(eq(foodNeeds.id, needId)).for("update");
  if (!need) return null;
  const pledges = await tx.select().from(foodNeedPledges).where(eq(foodNeedPledges.foodNeedId, needId));
  const total = pledges.reduce((sum, p) => sum + p.quantity, 0);
  // Two decimals, so sums of 0.1 do not leave crumbs
  return { ...need, pledges, remaining: Math.max(0, Math.round((need.quantity - total) * 100) / 100) };
}

/** Take back a pledge that has not arrived; the need opens again for what it covered. */
export function removePledge(pledgeId: number, owner: { donorId: number } | { charityId: number }) {
  return db.transaction(async (tx) => {
    const [found] = await tx.select({ needId: foodNeedPledges.foodNeedId }).from(foodNeedPledges).where(eq(foodNeedPledges.id, pledgeId));
    const need = found && (await lockNeed(tx, found.needId));
    if (!need || need.status === "Completed") return null;
    const pledge = need.pledges.find((p) => p.id === pledgeId);
    if (!pledge || pledge.receivedAt) return null;
    if ("donorId" in owner ? pledge.donorId !== owner.donorId : need.charityId !== owner.charityId) return null;
    await tx.delete(foodNeedPledges).where(eq(foodNeedPledges.id, pledgeId));
    await tx.update(foodNeeds).set({ status: "Pending" }).where(eq(foodNeeds.id, need.id));
    return { need, pledge };
  });
}

/**
 * Before a user is deleted: needs they pledged to open again, and open
 * donations they were due to collect go back to every charity. Otherwise the
 * first would stay Scheduled forever and the second would be deleted with them.
 */
export async function releaseCommitments(tx: Tx, userId: number) {
  await tx
    .update(foodNeeds)
    .set({ status: "Pending" })
    .where(
      and(
        eq(foodNeeds.status, "Scheduled"),
        inArray(
          foodNeeds.id,
          tx.select({ id: foodNeedPledges.foodNeedId }).from(foodNeedPledges).where(and(eq(foodNeedPledges.donorId, userId), isNull(foodNeedPledges.receivedAt))),
        ),
      ),
    );
  await tx.update(donorOffers).set(UNCLAIMED).where(and(eq(donorOffers.charityId, userId), eq(donorOffers.open, true), eq(donorOffers.status, "Scheduled")));
}

/** An open donation nobody has claimed */
export const UNCLAIMED = { status: "Pending", charityId: null, pickupAt: null, pickupCode: null, pickupCodeAttempts: 0, reminderSentAt: null } as const;
