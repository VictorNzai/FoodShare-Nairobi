"use server";

import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { lockNeed, removePledge, UNCLAIMED } from "@/db/queries/needs";
import { charityProfiles, charityVerifications, donorOffers, foodNeedPledges, foodNeeds, users } from "@/db/schema";
import { fail, ok, type ActionResult } from "@/lib/action";
import { safeEqual, sixDigitCode } from "@/lib/crypto";
import { formatQuantity } from "@/lib/format";
import { emails, trySendEmail } from "@/lib/mailer";
import { alertUser, LINKS, notifyAdmins } from "@/lib/notify";
import { announceOffer } from "@/lib/offers";
import { withinLimit } from "@/lib/rate-limit";
import { requireRole } from "@/lib/session";
import { checkDocument, putObject } from "@/lib/storage";
import { formatDay, formatNairobi, parseNairobiLocal, todayNairobi } from "@/lib/time";
import { acceptOfferSchema, charityProfileSchema, confirmPickupSchema, firstError, foodNeedSchema, verificationSchema } from "@/lib/validation";

const TOO_MANY = "You are doing that too often. Please wait a few minutes.";
const PICKUP_CODE_ATTEMPTS = 5;
const idSchema = z.coerce.number().int().positive();

// ---- Food needs ----

export async function postFoodNeed(data: FormData): Promise<ActionResult> {
  const charity = await requireRole("charity");
  if (!charity.charityVerifiedAt) return fail("Your charity must be verified before you can post food needs.");
  const parsed = foodNeedSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  if (!(await withinLimit(`need:${charity.id}`, 30, 3600))) return fail(TOO_MANY);

  const need = parsed.data;
  const [row] = await db.insert(foodNeeds).values({ charityId: charity.id, ...need }).returning({ createdAt: foodNeeds.createdAt });
  after(() =>
    trySendEmail({
      to: charity.email,
      ...emails.foodNeedPosted(charity.name, {
        foodItem: need.foodItem,
        quantity: formatQuantity(need.quantity, need.unit),
        pickupLocation: need.pickupLocation,
        date: formatDay(row.createdAt),
        notes: need.notes,
      }),
    }),
  );
  refresh();
  return ok("Food need submitted!");
}

/**
 * Stop asking for a need. If some of it already arrived it is kept as completed;
 * otherwise it is removed. Donors who were still going to bring food are told.
 */
export async function closeFoodNeed(id: number): Promise<ActionResult> {
  const charity = await requireRole("charity");
  const needId = idSchema.parse(id);
  const need = await db.transaction(async (tx) => {
    const found = await lockNeed(tx, needId);
    if (!found || found.charityId !== charity.id || found.status === "Completed") return null;
    if (found.pledges.some((p) => p.receivedAt)) {
      await tx.delete(foodNeedPledges).where(and(eq(foodNeedPledges.foodNeedId, needId), isNull(foodNeedPledges.receivedAt)));
      await tx.update(foodNeeds).set({ status: "Completed" }).where(eq(foodNeeds.id, needId));
    } else {
      await tx.delete(foodNeeds).where(eq(foodNeeds.id, needId));
    }
    return found;
  });
  if (!need) return fail("This request cannot be closed.");
  for (const donorId of new Set(need.pledges.filter((p) => !p.receivedAt).map((p) => p.donorId))) {
    await alertUser(donorId, { subject: "A food request was closed", message: `${charity.name} no longer needs ${need.foodItem}. Your pledge has been cancelled. Thank you for offering!`, link: LINKS.donorDonations });
  }
  refresh();
  return ok("Request closed.");
}

/** A donor's pledged food has arrived. The need is completed once everything it asked for is in. */
export async function markPledgeReceived(id: number): Promise<ActionResult> {
  const charity = await requireRole("charity");
  const pledgeId = idSchema.parse(id);
  const result = await db.transaction(async (tx) => {
    const [found] = await tx.select({ needId: foodNeedPledges.foodNeedId }).from(foodNeedPledges).where(eq(foodNeedPledges.id, pledgeId));
    const need = found && (await lockNeed(tx, found.needId));
    const pledge = need?.pledges.find((p) => p.id === pledgeId);
    if (!need || !pledge || need.charityId !== charity.id || pledge.receivedAt) return null;
    await tx.update(foodNeedPledges).set({ receivedAt: new Date() }).where(eq(foodNeedPledges.id, pledgeId));
    const done = need.remaining === 0 && need.pledges.every((p) => p.receivedAt || p.id === pledgeId);
    if (done) await tx.update(foodNeeds).set({ status: "Completed" }).where(eq(foodNeeds.id, need.id));
    return { need, pledge, done };
  });
  if (!result) return fail("This pledge is not waiting for a delivery.");
  const { need, pledge, done } = result;
  await alertUser(pledge.donorId, { subject: "Your food arrived", message: `${charity.name} received your ${formatQuantity(pledge.quantity, need.unit)} of ${need.foodItem}. Thank you!`, link: LINKS.donorDonations });
  refresh();
  return ok(done ? "Received. This request is complete!" : "Marked as received.");
}

/** The donor is not coming: free that part of the need for someone else. */
export async function dropPledge(id: number): Promise<ActionResult> {
  const charity = await requireRole("charity");
  const removed = await removePledge(idSchema.parse(id), { charityId: charity.id });
  if (!removed) return fail("This pledge can no longer be removed.");
  await alertUser(removed.pledge.donorId, { subject: "Your pledge was removed", message: `${charity.name} removed your pledge of ${removed.need.foodItem}. You can pledge again if you can still help.`, link: LINKS.donorDonations });
  refresh();
  return ok("Pledge removed. The request is open to other donors again.");
}

// ---- Donor offers ----

/** Check a pickup time someone typed: in the future, and before the food expires. */
function checkPickupTime(value: string, expiry: string): Date | string {
  const pickupAt = parseNairobiLocal(value);
  if (!pickupAt) return "Choose a pickup date and time.";
  if (pickupAt < new Date()) return "The pickup time must be in the future.";
  if (todayNairobi(pickupAt) > expiry) return `The food expires on ${formatDay(expiry)}. Choose an earlier pickup.`;
  return pickupAt;
}

/** Accept a donor's offer, or claim an open donation: the first charity to do it gets the food. */
export async function acceptOffer(data: FormData): Promise<ActionResult> {
  const charity = await requireRole("charity");
  if (!charity.charityVerifiedAt) return fail("Your charity must be verified before it can collect food.");
  const parsed = acceptOfferSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  // Each claim and cancellation tells other people, so it cannot be repeated without end
  if (!(await withinLimit(`accept:${charity.id}`, 30, 3600))) return fail(TOO_MANY);
  const available = and(
    eq(donorOffers.id, parsed.data.offerId),
    eq(donorOffers.status, "Pending"),
    or(eq(donorOffers.charityId, charity.id), and(eq(donorOffers.open, true), isNull(donorOffers.charityId))),
  );
  const [found] = await db.select({ expiry: donorOffers.expiry }).from(donorOffers).where(available);
  if (!found) {
    refresh(); // the list they clicked in is out of date
    return fail("This offer is no longer available.");
  }
  if (found.expiry < todayNairobi()) return fail("This food has expired.");
  const pickupAt = checkPickupTime(parsed.data.pickupAt, found.expiry);
  if (typeof pickupAt === "string") return fail(pickupAt);

  // The conditions are checked again here, so of two charities claiming at once only one succeeds
  const [offer] = await db
    .update(donorOffers)
    .set({ status: "Scheduled", charityId: charity.id, pickupAt, pickupCode: sixDigitCode(), pickupCodeAttempts: 0, reminderSentAt: null, overdueNotifiedAt: null })
    .where(available)
    .returning({ donorId: donorOffers.donorId, foodType: donorOffers.foodType });
  if (!offer) {
    refresh();
    return fail("Another charity has just claimed this donation.");
  }

  await alertUser(offer.donorId, {
    subject: "Your food will be collected",
    message: `${charity.name} accepted your ${offer.foodType} offer. Pickup: ${formatNairobi(pickupAt)}. Your pickup code is in the donation's details.`,
    link: LINKS.donorDonations,
  });
  refresh();
  return ok("Offer accepted. The donor has been told the pickup time.");
}

export async function reschedulePickup(data: FormData): Promise<ActionResult> {
  const charity = await requireRole("charity");
  const parsed = acceptOfferSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  const mine = and(eq(donorOffers.id, parsed.data.offerId), eq(donorOffers.charityId, charity.id), eq(donorOffers.status, "Scheduled"));
  const [found] = await db.select({ expiry: donorOffers.expiry }).from(donorOffers).where(mine);
  if (!found) return fail("This offer is not waiting for a pickup.");
  const pickupAt = checkPickupTime(parsed.data.pickupAt, found.expiry);
  if (typeof pickupAt === "string") return fail(pickupAt);
  const [offer] = await db.update(donorOffers).set({ pickupAt, reminderSentAt: null, overdueNotifiedAt: null }).where(mine).returning({ donorId: donorOffers.donorId, foodType: donorOffers.foodType });
  if (!offer) return fail("This offer is not waiting for a pickup.");
  await alertUser(offer.donorId, { subject: "Pickup time changed", message: `${charity.name} moved the pickup of your ${offer.foodType} to ${formatNairobi(pickupAt)}. Your pickup code stays the same.`, link: LINKS.donorDonations });
  refresh();
  return ok("Pickup moved. The donor has been told.");
}

/** The charity cannot collect after all. An open donation goes back to every charity. */
export async function cancelPickup(id: number): Promise<ActionResult> {
  const charity = await requireRole("charity");
  const mine = and(eq(donorOffers.id, idSchema.parse(id)), eq(donorOffers.charityId, charity.id), eq(donorOffers.status, "Scheduled"));
  const [offer] = await db.select({ open: donorOffers.open, expiry: donorOffers.expiry }).from(donorOffers).where(mine);
  const expired = offer && offer.expiry < todayNairobi();
  const [cancelled] = offer
    ? await db
        .update(donorOffers)
        .set(expired ? { status: "Expired", pickupCode: null } : offer.open ? UNCLAIMED : { status: "Cancelled", pickupCode: null })
        .where(mine)
        .returning()
    : [];
  if (!cancelled) return fail("This offer is not waiting for a pickup.");
  const next = expired ? "The food has now expired." : offer.open ? "It is open to other charities again." : "You can offer it to every charity from the donation's details.";
  await alertUser(cancelled.donorId, { subject: "Pickup cancelled", message: `${charity.name} cannot collect your ${cancelled.foodType}. ${next}`, link: LINKS.donorDonations });
  if (offer.open && !expired) {
    after(async () => {
      const [donor] = await db.select({ name: users.name }).from(users).where(eq(users.id, cancelled.donorId));
      if (donor) await announceOffer(donor.name, cancelled, charity.id);
    });
  }
  refresh();
  return ok("Pickup cancelled. The donor has been told.");
}

export async function denyOffer(id: number): Promise<ActionResult> {
  const charity = await requireRole("charity");
  const [offer] = await db
    .update(donorOffers)
    .set({ status: "Denied" })
    .where(and(eq(donorOffers.id, idSchema.parse(id)), eq(donorOffers.charityId, charity.id), eq(donorOffers.status, "Pending")))
    .returning({ donorId: donorOffers.donorId, foodType: donorOffers.foodType });
  if (!offer) return fail("This offer is no longer pending.");
  await alertUser(offer.donorId, { subject: "Your offer was not accepted", message: `${charity.name} could not take your ${offer.foodType} offer. You can offer it to every charity from the donation's details.`, link: LINKS.donorDonations });
  refresh();
  return ok("Offer denied.");
}

/** The charity collected the food: the donor's pickup code proves it. */
export async function confirmPickup(data: FormData): Promise<ActionResult> {
  const charity = await requireRole("charity");
  const parsed = confirmPickupSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { offerId, code, peopleFed } = parsed.data;
  const mine = and(eq(donorOffers.id, offerId), eq(donorOffers.charityId, charity.id), eq(donorOffers.status, "Scheduled"));

  // Count the try before checking it, so guesses sent at the same time cannot get past the limit
  const [offer] = await db
    .update(donorOffers)
    .set({ pickupCodeAttempts: sql`${donorOffers.pickupCodeAttempts} + 1` })
    .where(and(mine, lt(donorOffers.pickupCodeAttempts, PICKUP_CODE_ATTEMPTS)))
    .returning();
  if (!offer) {
    const [locked] = await db.select({ id: donorOffers.id }).from(donorOffers).where(mine);
    return fail(locked ? "Too many wrong codes. An admin has been asked to confirm this pickup." : "This offer is not waiting for a pickup.");
  }
  if (!offer.pickupCode || !safeEqual(code, offer.pickupCode)) {
    if (offer.pickupCodeAttempts >= PICKUP_CODE_ATTEMPTS) {
      await notifyAdmins(`${charity.name} entered too many wrong pickup codes for offer #${offerId}. Please confirm or cancel the pickup.`, LINKS.adminPickups);
      return fail("Too many wrong codes. An admin has been asked to confirm this pickup.");
    }
    return fail("That pickup code is not correct.");
  }

  const done = await db
    .update(donorOffers)
    .set({ status: "Completed", completedAt: new Date(), peopleFed, pickupCode: null })
    .where(mine)
    .returning({ id: donorOffers.id });
  if (!done.length) return fail("This offer is not waiting for a pickup.");

  await alertUser(offer.donorId, {
    subject: "Your food was collected",
    message: `${charity.name} collected your ${offer.foodType} donation.${peopleFed ? ` It helped feed ${peopleFed} people.` : ""} Thank you!`,
    link: LINKS.donorDonations,
  });
  refresh();
  return ok("Pickup confirmed. The donor has been told.");
}

// ---- Profile and verification ----

export async function updateCharityProfile(data: FormData): Promise<ActionResult> {
  const charity = await requireRole("charity");
  const parsed = charityProfileSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { name, phone, ...profile } = parsed.data;
  await db.transaction(async (tx) => {
    await tx.update(users).set({ name, phone }).where(eq(users.id, charity.id));
    await tx.update(charityProfiles).set(profile).where(eq(charityProfiles.userId, charity.id));
  });
  // Donors trust the verified name, so an admin should see when it changes
  if (charity.charityVerifiedAt && name !== charity.name) await notifyAdmins(`Verified charity "${charity.name}" is now called "${name}".`, LINKS.adminCharities);
  refresh();
  return ok("Profile updated!");
}

export async function submitVerification(data: FormData): Promise<ActionResult> {
  const charity = await requireRole("charity");
  if (charity.charityVerifiedAt) return ok("Your charity is already verified.");
  const parsed = verificationSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  if (!(await withinLimit(`verification:${charity.id}`, 5, 3600))) return fail(TOO_MANY);

  const tax = await checkDocument(data.get("taxDoc"), "Tax compliance certificate");
  if (typeof tax === "string") return fail(tax);
  const incorporation = await checkDocument(data.get("incorporationDoc"), "Certificate of incorporation");
  if (typeof incorporation === "string") return fail(incorporation);

  const [pending] = await db
    .select({ id: charityVerifications.id })
    .from(charityVerifications)
    .where(and(eq(charityVerifications.charityId, charity.id), eq(charityVerifications.status, "pending")));
  if (pending) return fail("Your verification is already waiting for review.");

  // Random names: nothing about the charity or the original file name is in the key
  const prefix = `charities/${charity.id}/${crypto.randomUUID()}`;
  const taxDocKey = `${prefix}-tax.${tax.ext}`;
  const incorporationDocKey = `${prefix}-incorporation.${incorporation.ext}`;
  await putObject(taxDocKey, tax.bytes, tax.type);
  await putObject(incorporationDocKey, incorporation.bytes, incorporation.type);

  try {
    await db.insert(charityVerifications).values({ charityId: charity.id, ...parsed.data, taxDocKey, incorporationDocKey });
  } catch (err) {
    // Two submissions at once: the partial unique index lets only one through
    if ((err as { cause?: { code?: string } }).cause?.code === "23505") return fail("Your verification is already waiting for review.");
    throw err;
  }
  await notifyAdmins(`${charity.name} submitted documents for verification.`, LINKS.adminVerifications);
  refresh();
  return ok("Verification submitted! An admin will review your documents.");
}
