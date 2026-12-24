"use server";

import { and, eq, or } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { cases, donorOffers, feedback, users } from "@/db/schema";
import { deleteAccount, removeDocuments, sendAlerts } from "@/lib/accounts";
import { fail, ok, type ActionResult } from "@/lib/action";
import { LINKS, notifyAdmins } from "@/lib/notify";
import { withinLimit } from "@/lib/rate-limit";
import { verifySecret } from "@/lib/password";
import { destroySession, getCurrentUser } from "@/lib/session";
import { caseSchema, feedbackSchema, firstError } from "@/lib/validation";

const TOO_MANY = "You are doing that too often. Please wait a few minutes.";

async function donorOrCharity() {
  const user = await getCurrentUser();
  return user && (user.role === "donor" || user.role === "charity") ? user : null;
}

export async function submitFeedback(data: FormData): Promise<ActionResult> {
  const user = await donorOrCharity();
  if (!user) return fail("Please log in again.");
  const parsed = feedbackSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  if (!(await withinLimit(`feedback:${user.id}`, 10, 3600))) return fail(TOO_MANY);
  await db.insert(feedback).values({ userId: user.id, ...parsed.data });
  return ok("Thank you for your feedback!");
}

/** A complaint (donor or charity) or an appeal of a rejected verification (charity). */
export async function submitCase(data: FormData): Promise<ActionResult> {
  const user = await donorOrCharity();
  if (!user) return fail("Please log in again.");
  const parsed = caseSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { kind, offerId, description } = parsed.data;
  if (kind === "appeal" && user.role !== "charity") return fail("Only charities can appeal a verification.");
  if (!(await withinLimit(`case:${user.id}`, 10, 3600))) return fail(TOO_MANY);

  // A report can only name an offer the person took part in
  if (offerId) {
    const [offer] = await db
      .select({ id: donorOffers.id })
      .from(donorOffers)
      .where(and(eq(donorOffers.id, offerId), or(eq(donorOffers.donorId, user.id), eq(donorOffers.charityId, user.id))));
    if (!offer) return fail(`Offer #${offerId} is not one of yours.`);
  }

  await db.insert(cases).values({ kind, reporterId: user.id, offerId, description });
  await notifyAdmins(`New ${kind} from ${user.name}.`, LINKS.adminCases);
  refresh();
  return ok("Report sent. An admin will reply here.");
}

/** Delete the signed-in donor's or charity's account and everything it owns, after checking the password. */
export async function deleteOwnAccount(data: FormData): Promise<ActionResult> {
  const user = await donorOrCharity();
  if (!user) return fail("Please log in again.");
  if (!(await withinLimit(`delete:${user.id}`, 5, 900))) return fail(TOO_MANY);
  const [row] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, user.id));
  if (!row || !(await verifySecret(String(data.get("password") ?? ""), row.passwordHash))) {
    return fail("That password is not correct.");
  }
  await destroySession();
  const { alerts, documents } = await db.transaction((tx) => deleteAccount(tx, user));
  await sendAlerts(alerts);
  removeDocuments(documents);
  redirect("/");
}
