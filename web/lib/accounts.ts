import "server-only";
import { and, eq, inArray, isNotNull, isNull, ne, notInArray, or } from "drizzle-orm";
import { after } from "next/server";
import type { Tx } from "@/db";
import { UNCLAIMED } from "@/db/queries/needs";
import { authTokens, cases, charityProfiles, charityVerifications, donorOffers, feedback, foodNeedPledges, foodNeeds, notifications, recurringDonations, sessions, users } from "@/db/schema";
import { formatQuantity } from "./format";
import { alertUser, LINKS } from "./notify";
import { deleteObjects } from "./storage";

type Account = { id: number; name: string; role: "donor" | "charity" | "admin" };
type Alert = { userId: number; subject: string; message: string; link: string };

/**
 * An account is banned or deleted: end everything it had promised, so nobody
 * waits for food or a pickup that will not come. Returns who to tell once the
 * transaction is done (sendAlerts).
 */
export async function releaseCommitments(tx: Tx, user: Account): Promise<Alert[]> {
  const alerts: Alert[] = [];
  const live = inArray(donorOffers.status, ["Pending", "Scheduled"]);
  const cancelled = { status: "Cancelled", pickupCode: null } as const;

  if (user.role === "charity") {
    const reopened = await tx
      .update(donorOffers)
      .set(UNCLAIMED)
      .where(and(eq(donorOffers.charityId, user.id), eq(donorOffers.open, true), live))
      .returning({ donorId: donorOffers.donorId, foodType: donorOffers.foodType });
    const ended = await tx
      .update(donorOffers)
      .set(cancelled)
      .where(and(eq(donorOffers.charityId, user.id), eq(donorOffers.open, false), live))
      .returning({ donorId: donorOffers.donorId, foodType: donorOffers.foodType });
    for (const o of reopened) alerts.push({ userId: o.donorId, subject: "Pickup cancelled", message: `${user.name} can no longer collect your ${o.foodType}. It is open to other charities again.`, link: LINKS.donorDonations });
    for (const o of ended) alerts.push({ userId: o.donorId, subject: "Offer cancelled", message: `${user.name} can no longer take your ${o.foodType}. You can offer it to every charity from the donation's details.`, link: LINKS.donorDonations });

    const repeats = await tx.select({ donorId: recurringDonations.donorId, foodType: recurringDonations.foodType }).from(recurringDonations).where(eq(recurringDonations.charityId, user.id));
    for (const r of repeats) alerts.push({ userId: r.donorId, subject: "Repeat donation stopped", message: `${user.name} can no longer take food, so your repeat ${r.foodType} donation to them is not being posted. You can set up a new one for every charity.`, link: LINKS.donorDonations });

    const dropped = await tx
      .delete(foodNeedPledges)
      .where(and(isNull(foodNeedPledges.receivedAt), inArray(foodNeedPledges.foodNeedId, tx.select({ id: foodNeeds.id }).from(foodNeeds).where(eq(foodNeeds.charityId, user.id)))))
      .returning({ donorId: foodNeedPledges.donorId, needId: foodNeedPledges.foodNeedId });
    if (dropped.length) await tx.update(foodNeeds).set({ status: "Pending" }).where(and(inArray(foodNeeds.id, dropped.map((p) => p.needId)), eq(foodNeeds.status, "Scheduled")));
    for (const donorId of new Set(dropped.map((p) => p.donorId))) {
      alerts.push({ userId: donorId, subject: "Your pledge was cancelled", message: `${user.name} can no longer receive food, so your pledge to them has been cancelled. Please do not deliver it.`, link: LINKS.donorDonations });
    }
  }

  if (user.role === "donor") {
    const ended = await tx
      .update(donorOffers)
      .set(cancelled)
      .where(and(eq(donorOffers.donorId, user.id), live))
      .returning({ charityId: donorOffers.charityId, foodType: donorOffers.foodType });
    for (const o of ended) {
      if (o.charityId) alerts.push({ userId: o.charityId, subject: "A donation was withdrawn", message: `${user.name}'s ${o.foodType} donation is no longer available. There is nothing to collect.`, link: LINKS.charityOffers });
    }
    const dropped = await tx
      .delete(foodNeedPledges)
      .where(and(eq(foodNeedPledges.donorId, user.id), isNull(foodNeedPledges.receivedAt)))
      .returning({ needId: foodNeedPledges.foodNeedId, quantity: foodNeedPledges.quantity });
    if (dropped.length) {
      const needs = await tx.select().from(foodNeeds).where(inArray(foodNeeds.id, dropped.map((p) => p.needId)));
      await tx.update(foodNeeds).set({ status: "Pending" }).where(and(inArray(foodNeeds.id, needs.map((n) => n.id)), eq(foodNeeds.status, "Scheduled")));
      for (const p of dropped) {
        const need = needs.find((n) => n.id === p.needId)!;
        alerts.push({ userId: need.charityId, subject: "A pledge was cancelled", message: `${user.name} can no longer bring ${formatQuantity(p.quantity, need.unit)} of ${need.foodItem}. Your request is open to other donors again.`, link: LINKS.charityRequests });
      }
    }
  }
  return alerts;
}

/**
 * Delete an account. If food really changed hands, the other side's records and
 * certificates depend on it: then everything personal is erased and an empty
 * "Deleted donor" or "Deleted charity" stays behind. Otherwise the row goes too.
 */
export async function deleteAccount(tx: Tx, user: Account): Promise<{ alerts: Alert[]; documents: string[] }> {
  if (user.role === "admin") {
    await tx.delete(users).where(eq(users.id, user.id));
    return { alerts: [], documents: [] };
  }
  const alerts = await releaseCommitments(tx, user);
  const verifications = await tx.delete(charityVerifications).where(eq(charityVerifications.charityId, user.id)).returning({ tax: charityVerifications.taxDocKey, incorporation: charityVerifications.incorporationDocKey });
  const documents = verifications.flatMap((v) => [v.tax, v.incorporation]);

  // A chosen charity's offers belong to their donors: let go of them instead of deleting them
  if (user.role === "charity") await tx.update(donorOffers).set({ open: true, charityId: null }).where(and(eq(donorOffers.charityId, user.id), ne(donorOffers.status, "Completed")));
  else await tx.delete(donorOffers).where(and(eq(donorOffers.donorId, user.id), ne(donorOffers.status, "Completed")));

  const received = tx.select({ id: foodNeedPledges.foodNeedId }).from(foodNeedPledges).where(isNotNull(foodNeedPledges.receivedAt));
  const [pickup] = await tx.select({ id: donorOffers.id }).from(donorOffers).where(or(eq(donorOffers.donorId, user.id), eq(donorOffers.charityId, user.id))).limit(1);
  const [delivery] = await tx
    .select({ id: foodNeedPledges.id })
    .from(foodNeedPledges)
    .innerJoin(foodNeeds, eq(foodNeeds.id, foodNeedPledges.foodNeedId))
    .where(and(isNotNull(foodNeedPledges.receivedAt), or(eq(foodNeedPledges.donorId, user.id), eq(foodNeeds.charityId, user.id))))
    .limit(1);
  if (!pickup && !delivery) {
    await tx.delete(users).where(eq(users.id, user.id));
    return { alerts, documents };
  }

  if (user.role === "donor") {
    await tx.update(donorOffers).set({ pickupAddress: "Removed", notes: null }).where(eq(donorOffers.donorId, user.id));
    await tx.update(foodNeedPledges).set({ pickupLocation: "Removed", contactPhone: "-", notes: null }).where(eq(foodNeedPledges.donorId, user.id));
  } else {
    const mine = eq(foodNeeds.charityId, user.id);
    await tx.delete(foodNeeds).where(and(mine, notInArray(foodNeeds.id, received)));
    await tx.update(foodNeeds).set({ status: "Completed", pickupLocation: "Removed", notes: null }).where(mine);
    await tx.delete(charityProfiles).where(eq(charityProfiles.userId, user.id));
  }
  await tx.delete(recurringDonations).where(or(eq(recurringDonations.donorId, user.id), eq(recurringDonations.charityId, user.id)));
  await tx.delete(cases).where(eq(cases.reporterId, user.id));
  await tx.delete(feedback).where(eq(feedback.userId, user.id));
  await tx.delete(notifications).where(eq(notifications.userId, user.id));
  await tx.delete(authTokens).where(eq(authTokens.userId, user.id));
  await tx.delete(sessions).where(eq(sessions.userId, user.id));
  await tx
    .update(users)
    .set({ name: `Deleted ${user.role}`, email: `deleted-${user.id}@deleted.invalid`, phone: null, passwordHash: "", status: "banned", emailVerifiedAt: null, deletedAt: new Date() })
    .where(eq(users.id, user.id));
  return { alerts, documents };
}

export async function sendAlerts(alerts: Alert[]) {
  for (const { userId, ...update } of alerts) await alertUser(userId, update);
}

/** Remove a deleted charity's verification documents from storage, after the response */
export function removeDocuments(keys: string[]) {
  if (keys.length) after(() => deleteObjects(keys));
}
