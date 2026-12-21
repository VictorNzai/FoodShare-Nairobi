"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { charityProfiles, charityVerifications, donorOffers, foodNeeds, users } from "@/db/schema";
import { fail, ok, type ActionResult } from "@/lib/action";
import { safeEqual, sixDigitCode } from "@/lib/crypto";
import { formatQuantity } from "@/lib/format";
import { emails, trySendEmail } from "@/lib/mailer";
import { LINKS, notify, notifyAdmins } from "@/lib/notify";
import { withinLimit } from "@/lib/rate-limit";
import { requireRole } from "@/lib/session";
import { checkDocument, putObject } from "@/lib/storage";
import { formatDay, formatNairobi, parseNairobiLocal } from "@/lib/time";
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
  await trySendEmail({
    to: charity.email,
    ...emails.foodNeedPosted(charity.name, {
      foodItem: need.foodItem,
      quantity: formatQuantity(need.quantity, need.unit),
      pickupLocation: need.pickupLocation,
      date: formatDay(row.createdAt),
      notes: need.notes,
    }),
  });
  refresh();
  return ok("Food need submitted!");
}

/** Remove a need that has not been fulfilled. */
export async function cancelFoodNeed(id: number): Promise<ActionResult> {
  const charity = await requireRole("charity");
  const needId = idSchema.parse(id);
  const deleted = await db
    .delete(foodNeeds)
    .where(and(eq(foodNeeds.id, needId), eq(foodNeeds.charityId, charity.id), ne(foodNeeds.status, "Completed")))
    .returning({ id: foodNeeds.id });
  if (!deleted.length) return fail("This request cannot be cancelled.");
  refresh();
  return ok("Request cancelled.");
}

/** The pledged food has arrived. */
export async function markNeedArrived(id: number): Promise<ActionResult> {
  const charity = await requireRole("charity");
  const needId = idSchema.parse(id);
  const updated = await db
    .update(foodNeeds)
    .set({ status: "Completed" })
    .where(and(eq(foodNeeds.id, needId), eq(foodNeeds.charityId, charity.id), eq(foodNeeds.status, "Scheduled")))
    .returning({ id: foodNeeds.id });
  if (!updated.length) return fail("This request is not waiting for a delivery.");
  refresh();
  return ok("Marked as completed!");
}

// ---- Donor offers ----

export async function acceptOffer(data: FormData): Promise<ActionResult> {
  const charity = await requireRole("charity");
  const parsed = acceptOfferSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  const pickupAt = parseNairobiLocal(parsed.data.pickupAt);
  if (!pickupAt) return fail("Choose a pickup date and time.");
  if (pickupAt < new Date()) return fail("The pickup time must be in the future.");

  const [offer] = await db
    .update(donorOffers)
    .set({ status: "Scheduled", pickupAt, pickupCode: sixDigitCode(), pickupCodeAttempts: 0 })
    .where(and(eq(donorOffers.id, parsed.data.offerId), eq(donorOffers.charityId, charity.id), eq(donorOffers.status, "Pending")))
    .returning({ donorId: donorOffers.donorId, foodType: donorOffers.foodType });
  if (!offer) return fail("This offer is no longer pending.");

  await notify(
    offer.donorId,
    `${charity.name} accepted your ${offer.foodType} offer. Pickup: ${formatNairobi(pickupAt)}. Your pickup code is in the donation's details.`,
    LINKS.donorDonations,
  );
  refresh();
  return ok("Offer accepted. The donor has been told the pickup time.");
}

export async function denyOffer(id: number): Promise<ActionResult> {
  const charity = await requireRole("charity");
  const [offer] = await db
    .update(donorOffers)
    .set({ status: "Denied" })
    .where(and(eq(donorOffers.id, idSchema.parse(id)), eq(donorOffers.charityId, charity.id), eq(donorOffers.status, "Pending")))
    .returning({ donorId: donorOffers.donorId, foodType: donorOffers.foodType });
  if (!offer) return fail("This offer is no longer pending.");
  await notify(offer.donorId, `${charity.name} could not take your ${offer.foodType} offer.`, LINKS.donorDonations);
  refresh();
  return ok("Offer denied.");
}

/** The charity collected the food: the donor's pickup code proves it. */
export async function confirmPickup(data: FormData): Promise<ActionResult> {
  const charity = await requireRole("charity");
  const parsed = confirmPickupSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { offerId, code, peopleFed } = parsed.data;

  const [offer] = await db
    .select()
    .from(donorOffers)
    .where(and(eq(donorOffers.id, offerId), eq(donorOffers.charityId, charity.id), eq(donorOffers.status, "Scheduled")));
  if (!offer) return fail("This offer is not waiting for a pickup.");
  // Offers copied from the old system may have been accepted before codes existed
  if (offer.pickupCode) {
    if (offer.pickupCodeAttempts >= PICKUP_CODE_ATTEMPTS) {
      return fail("Too many wrong codes. Please ask an admin to confirm this pickup.");
    }
    if (!safeEqual(code, offer.pickupCode)) {
      await db
        .update(donorOffers)
        .set({ pickupCodeAttempts: sql`${donorOffers.pickupCodeAttempts} + 1` })
        .where(eq(donorOffers.id, offerId));
      return fail("That pickup code is not correct.");
    }
  }

  const done = await db
    .update(donorOffers)
    .set({ status: "Completed", completedAt: new Date(), peopleFed, pickupCode: null })
    .where(and(eq(donorOffers.id, offerId), eq(donorOffers.status, "Scheduled")))
    .returning({ id: donorOffers.id });
  if (!done.length) return fail("This offer is not waiting for a pickup.");

  await notify(
    offer.donorId,
    `${charity.name} collected your ${offer.foodType} donation.${peopleFed ? ` It helped feed ${peopleFed} people.` : ""} Thank you!`,
    LINKS.donorDonations,
  );
  refresh();
  return ok("Pickup confirmed. The donor has been told.");
}

// ---- Profile and verification ----

export async function updateCharityProfile(data: FormData): Promise<ActionResult> {
  const charity = await requireRole("charity");
  const parsed = charityProfileSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { name, ...profile } = parsed.data;
  await db.transaction(async (tx) => {
    await tx.update(users).set({ name }).where(eq(users.id, charity.id));
    await tx.update(charityProfiles).set(profile).where(eq(charityProfiles.userId, charity.id));
  });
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
