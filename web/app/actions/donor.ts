"use server";

import { and, eq, gte, inArray, isNull, or } from "drizzle-orm";
import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { lockNeed, removePledge, UNCLAIMED } from "@/db/queries/needs";
import { authTokens, charityProfiles, donorOffers, foodNeedPledges, foodNeeds, recurringDonations, users } from "@/db/schema";
import { fail, ok, type ActionResult } from "@/lib/action";
import { formatQuantity } from "@/lib/format";
import { emails, trySendEmail } from "@/lib/mailer";
import { alertUser, LINKS, notify } from "@/lib/notify";
import { announceOffer, canTakeFood } from "@/lib/offers";
import { withinLimit } from "@/lib/rate-limit";
import { requireRole } from "@/lib/session";
import { daysBetween, formatDay, todayNairobi } from "@/lib/time";
import { donorProfileSchema, email, firstError, offerSchema, pledgeSchema, weekdaysSchema } from "@/lib/validation";

const TOO_MANY = "You are doing that too often. Please wait a few minutes.";
const idSchema = z.coerce.number().int().positive();

/** Offer food to one charity, or to every verified charity; once, or repeated on chosen weekdays. */
export async function createOffer(data: FormData): Promise<ActionResult> {
  const donor = await requireRole("donor");
  const parsed = offerSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  const days = weekdaysSchema.safeParse(data.getAll("weekdays"));
  if (!days.success) return fail("Choose the days to repeat on.");
  if (!(await withinLimit(`offer:${donor.id}`, 30, 3600))) return fail(TOO_MANY);
  const offer = parsed.data;

  // Only active, verified charities take offers
  if (offer.charityId) {
    const [charity] = await db
      .select({ id: users.id })
      .from(users)
      .innerJoin(charityProfiles, eq(charityProfiles.userId, users.id))
      .where(and(eq(users.id, offer.charityId), canTakeFood))
      .limit(1);
    if (!charity) return fail("This charity is not taking offers right now.");
  }

  const today = todayNairobi();
  const weekdays = [...new Set(days.data)].sort();
  await db.transaction(async (tx) => {
    await tx.insert(donorOffers).values({ donorId: donor.id, open: offer.charityId === null, ...offer });
    if (weekdays.length) {
      const { expiry, ...plan } = offer;
      // Today's offer is the one just made; the daily job makes the rest
      await tx.insert(recurringDonations).values({ donorId: donor.id, ...plan, shelfLifeDays: daysBetween(today, expiry), weekdays, lastRunOn: today });
    }
  });
  after(() => announceOffer(donor.name, offer));
  refresh();
  const repeat = weekdays.length ? " It will repeat on the days you chose." : "";
  return ok((offer.charityId ? "Offer submitted successfully!" : "Donation posted! Every verified charity can now claim it.") + repeat);
}

/** Take back an offer that has not been collected. */
export async function withdrawOffer(id: number): Promise<ActionResult> {
  const donor = await requireRole("donor");
  const [offer] = await db
    .update(donorOffers)
    .set({ status: "Cancelled", pickupCode: null })
    .where(and(eq(donorOffers.id, idSchema.parse(id)), eq(donorOffers.donorId, donor.id), inArray(donorOffers.status, ["Pending", "Scheduled"])))
    .returning({ charityId: donorOffers.charityId, foodType: donorOffers.foodType });
  if (!offer) return fail("This donation can no longer be withdrawn.");
  if (offer.charityId) {
    await alertUser(offer.charityId, { subject: "A donation was withdrawn", message: `${donor.name} withdrew their ${offer.foodType} offer. There is nothing to collect.`, link: LINKS.charityOffers });
  }
  refresh();
  return ok("Donation withdrawn.");
}

/** A charity said no, never answered, or the pickup fell through: offer the same food to every charity. */
export async function openToAll(id: number): Promise<ActionResult> {
  const donor = await requireRole("donor");
  if (!(await withinLimit(`offer:${donor.id}`, 30, 3600))) return fail(TOO_MANY);
  const reofferable = and(
    eq(donorOffers.id, idSchema.parse(id)),
    eq(donorOffers.donorId, donor.id),
    or(inArray(donorOffers.status, ["Denied", "Cancelled"]), and(eq(donorOffers.status, "Pending"), eq(donorOffers.open, false))),
    gte(donorOffers.expiry, todayNairobi()),
  );
  const [before] = await db.select({ status: donorOffers.status, charityId: donorOffers.charityId }).from(donorOffers).where(reofferable);
  const [offer] = await db.update(donorOffers).set({ ...UNCLAIMED, open: true, expiryNotifiedAt: null }).where(reofferable).returning();
  if (!before || !offer) return fail("This donation has expired or is already on offer.");
  if (before.status === "Pending" && before.charityId) {
    await notify(before.charityId, `${donor.name} opened their ${offer.foodType} offer to every charity. You can still claim it.`, LINKS.charityOffers);
  }
  // The charity that had it first already knows about this food
  after(() => announceOffer(donor.name, offer, before.charityId ?? undefined));
  refresh();
  return ok("Every verified charity can now claim it.");
}

export async function stopRecurring(id: number): Promise<ActionResult> {
  const donor = await requireRole("donor");
  const stopped = await db
    .delete(recurringDonations)
    .where(and(eq(recurringDonations.id, idSchema.parse(id)), eq(recurringDonations.donorId, donor.id)))
    .returning({ id: recurringDonations.id });
  if (!stopped.length) return fail("This repeat donation was already stopped.");
  refresh();
  return ok("Repeat donation stopped. Offers already made stay open.");
}

/** Promise to bring some or all of a charity's food need. */
export async function pledgeToNeed(data: FormData): Promise<ActionResult> {
  const donor = await requireRole("donor");
  const parsed = pledgeSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  if (!(await withinLimit(`pledge:${donor.id}`, 30, 3600))) return fail(TOO_MANY);
  const { needId, ...pledge } = parsed.data;

  const result = await db.transaction(async (tx) => {
    const need = await lockNeed(tx, needId);
    if (!need || need.status !== "Pending" || need.remaining <= 0) return "Other donors have already covered this request.";
    if (pledge.quantity > need.remaining) return `Only ${formatQuantity(need.remaining, need.unit)} is still needed.`;
    const [charity] = await tx.select({ name: users.name, email: users.email }).from(users).where(and(eq(users.id, need.charityId), eq(users.status, "active")));
    if (!charity) return "This charity is not taking donations right now.";
    await tx.insert(foodNeedPledges).values({ foodNeedId: needId, donorId: donor.id, ...pledge });
    if (pledge.quantity === need.remaining) await tx.update(foodNeeds).set({ status: "Scheduled" }).where(eq(foodNeeds.id, needId));
    return { need, charity };
  });
  if (typeof result === "string") return fail(result);

  const { need, charity } = result;
  const quantity = formatQuantity(pledge.quantity, need.unit);
  await notify(need.charityId, `${donor.name} pledged ${quantity} of ${need.foodItem}.`, LINKS.charityRequests);
  after(() => trySendEmail({ to: charity.email, ...emails.pledgeReceived(charity.name, { ...pledge, quantity, pickupDate: formatDay(pledge.pickupDate) }) }));
  refresh();
  return ok("Pledge submitted! Thank you for helping.");
}

export async function cancelPledge(id: number): Promise<ActionResult> {
  const donor = await requireRole("donor");
  const removed = await removePledge(idSchema.parse(id), { donorId: donor.id });
  if (!removed) return fail("This pledge can no longer be cancelled.");
  const { need, pledge } = removed;
  await alertUser(need.charityId, {
    subject: "A pledge was cancelled",
    message: `${donor.name} cancelled their pledge of ${formatQuantity(pledge.quantity, need.unit)} of ${need.foodItem}. Your request is open to other donors again.`,
    link: LINKS.charityRequests,
  });
  refresh();
  return ok("Pledge cancelled. The charity has been told.");
}

const profileWithEmail = donorProfileSchema.extend({ email });

export async function updateDonorProfile(data: FormData): Promise<ActionResult> {
  const donor = await requireRole("donor");
  const parsed = profileWithEmail.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { name, phone, email: newEmail } = parsed.data;
  const emailChanged = newEmail !== donor.email;
  try {
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ name, phone, email: newEmail, ...(emailChanged ? { emailVerifiedAt: null } : {}) })
        .where(eq(users.id, donor.id));
      // Codes and reset links sent to the old address must not work for the new one
      if (emailChanged) await tx.update(authTokens).set({ usedAt: new Date() }).where(and(eq(authTokens.userId, donor.id), isNull(authTokens.usedAt)));
    });
  } catch (err) {
    if ((err as { cause?: { code?: string } }).cause?.code === "23505") return fail("Another donor account already uses that email.");
    throw err;
  }
  refresh();
  // A changed email address has not been verified
  return ok(emailChanged ? "Profile updated! Please verify your new email address." : "Profile updated!");
}
