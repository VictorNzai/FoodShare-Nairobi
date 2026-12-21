"use server";

import { and, eq, isNotNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { db } from "@/db";
import { charityProfiles, donorOffers, foodDonations, foodNeedPledges, foodNeeds, users } from "@/db/schema";
import { fail, ok, type ActionResult } from "@/lib/action";
import { formatQuantity } from "@/lib/format";
import { emails, trySendEmail } from "@/lib/mailer";
import { LINKS, notify } from "@/lib/notify";
import { withinLimit } from "@/lib/rate-limit";
import { requireRole } from "@/lib/session";
import { formatDay } from "@/lib/time";
import { donationSchema, email, donorProfileSchema, firstError, offerSchema, pledgeSchema } from "@/lib/validation";

const TOO_MANY = "You are doing that too often. Please wait a few minutes.";

/** Offer food to one charity. */
export async function createOffer(data: FormData): Promise<ActionResult> {
  const donor = await requireRole("donor");
  const parsed = offerSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  if (!(await withinLimit(`offer:${donor.id}`, 30, 3600))) return fail(TOO_MANY);
  const { charityId, ...offer } = parsed.data;

  // Only active, verified charities take offers
  const [charity] = await db
    .select({ id: users.id })
    .from(users)
    .innerJoin(charityProfiles, eq(charityProfiles.userId, users.id))
    .where(and(eq(users.id, charityId), eq(users.role, "charity"), eq(users.status, "active"), isNotNull(charityProfiles.verifiedAt)))
    .limit(1);
  if (!charity) return fail("This charity is not taking offers right now.");

  await db.insert(donorOffers).values({ donorId: donor.id, charityId, ...offer });
  await notify(charityId, `${donor.name} offered ${formatQuantity(offer.quantity, offer.unit)} of ${offer.foodType}.`, LINKS.charityOffers);
  refresh();
  return ok("Offer submitted successfully!");
}

/** A general donation, not addressed to a charity. */
export async function createDonation(data: FormData): Promise<ActionResult> {
  const donor = await requireRole("donor");
  const parsed = donationSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  if (!(await withinLimit(`donation:${donor.id}`, 30, 3600))) return fail(TOO_MANY);
  await db.insert(foodDonations).values({ donorId: donor.id, ...parsed.data });
  refresh();
  return ok("Donation submitted successfully!");
}

/** Promise to fulfil a charity's food need. A need takes one pledge. */
export async function pledgeToNeed(data: FormData): Promise<ActionResult> {
  const donor = await requireRole("donor");
  const parsed = pledgeSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { needId, ...pledge } = parsed.data;

  const need = await db.transaction(async (tx) => {
    // Claim the need: only one donor can move it from Pending to Scheduled
    const [claimed] = await tx
      .update(foodNeeds)
      .set({ status: "Scheduled" })
      .where(and(eq(foodNeeds.id, needId), eq(foodNeeds.status, "Pending")))
      .returning({ id: foodNeeds.id, charityId: foodNeeds.charityId, foodItem: foodNeeds.foodItem });
    if (!claimed) return null;
    await tx.insert(foodNeedPledges).values({ foodNeedId: needId, donorId: donor.id, ...pledge });
    return claimed;
  });
  if (!need) return fail("Another donor has already pledged to this request.");

  const [charity] = await db.select({ name: users.name, email: users.email }).from(users).where(eq(users.id, need.charityId));
  await notify(need.charityId, `${donor.name} pledged to fulfil one of your food requests.`, LINKS.charityRequests);
  if (charity) {
    await trySendEmail({
      to: charity.email,
      ...emails.pledgeReceived(charity.name, { ...pledge, pickupDate: formatDay(pledge.pickupDate) }),
    });
  }
  refresh();
  return ok("Pledge submitted! Thank you for helping.");
}

const profileWithEmail = donorProfileSchema.extend({ email });

export async function updateDonorProfile(data: FormData): Promise<ActionResult> {
  const donor = await requireRole("donor");
  const parsed = profileWithEmail.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { name, phone, email: newEmail } = parsed.data;
  const emailChanged = newEmail !== donor.email;
  try {
    await db
      .update(users)
      .set({ name, phone, email: newEmail, ...(emailChanged ? { emailVerifiedAt: null } : {}) })
      .where(eq(users.id, donor.id));
  } catch (err) {
    if ((err as { cause?: { code?: string } }).cause?.code === "23505") return fail("Another donor account already uses that email.");
    throw err;
  }
  refresh();
  // A changed email address has not been verified
  return ok(emailChanged ? "Profile updated! Please verify your new email address." : "Profile updated!");
}
