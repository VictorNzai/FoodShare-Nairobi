"use server";

import { and, count, eq, isNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db, type Tx } from "@/db";
import { auditLog, cases, charityProfiles, charityVerifications, donorOffers, users } from "@/db/schema";
import { deleteAccount, releaseCommitments, removeDocuments, sendAlerts } from "@/lib/accounts";
import { fail, ok, type ActionResult } from "@/lib/action";
import { randomToken } from "@/lib/crypto";
import { emails, trySendEmail } from "@/lib/mailer";
import { alertUser, LINKS, notify } from "@/lib/notify";
import { hashSecret } from "@/lib/password";
import { destroyAllSessions, requireRole } from "@/lib/session";
import { caseUpdateSchema, firstError, rejectionReasonSchema, resolvePickupSchema } from "@/lib/validation";

const idSchema = z.coerce.number().int().positive();

function audit(tx: Tx | typeof db, actorId: number, action: string, targetUserId: number | null, details: Record<string, unknown> = {}) {
  return tx.insert(auditLog).values({ actorId, action, targetUserId, details });
}

// ---- Charity verification ----

export async function reviewVerification(id: number, decision: "approved" | "rejected", reason?: string): Promise<ActionResult> {
  const admin = await requireRole("admin");
  const verificationId = idSchema.parse(id);
  const status = z.enum(["approved", "rejected"]).parse(decision);
  let rejectionReason: string | null = null;
  if (status === "rejected") {
    const parsed = rejectionReasonSchema.safeParse(reason);
    if (!parsed.success) return fail(firstError(parsed.error));
    rejectionReason = parsed.data;
  }

  const charity = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(charityVerifications)
      .set({ status, rejectionReason, reviewedBy: admin.id, reviewedAt: new Date() })
      .where(and(eq(charityVerifications.id, verificationId), eq(charityVerifications.status, "pending")))
      .returning();
    if (!row) return null;
    if (status === "approved") {
      // The reviewed details become the charity's profile
      await tx
        .update(charityProfiles)
        .set({ verifiedAt: new Date(), address: row.address, contact: row.contact, description: row.description })
        .where(eq(charityProfiles.userId, row.charityId));
    }
    await audit(tx, admin.id, `verification.${status}`, row.charityId, { verificationId });
    const [user] = await tx.select({ id: users.id, name: users.name, email: users.email }).from(users).where(eq(users.id, row.charityId));
    return user;
  });
  if (!charity) return fail("This request has already been reviewed.");

  if (status === "approved") {
    await trySendEmail({ to: charity.email, ...emails.charityApproved(charity.name) });
    await notify(charity.id, "Your charity has been verified. You can now post food needs.", LINKS.charityRequests);
  } else {
    // The inbox keeps 255 characters; the email and the profile page have the whole reason
    await alertUser(charity.id, { subject: "Your verification was not approved", message: `Your verification was not approved: ${rejectionReason} You can submit new documents or appeal.`, link: LINKS.charityProfile });
  }
  refresh();
  return ok(status === "approved" ? "Charity approved." : "Charity verification rejected.");
}

// ---- Users ----

async function targetUser(id: number) {
  const [user] = await db.select().from(users).where(and(eq(users.id, idSchema.parse(id)), isNull(users.deletedAt)));
  return user ?? null;
}

export async function setUserStatus(id: number, status: "active" | "banned"): Promise<ActionResult> {
  const admin = await requireRole("admin");
  const next = z.enum(["active", "banned"]).parse(status);
  const user = await targetUser(id);
  if (!user) return fail("User not found.");
  if (user.id === admin.id) return fail("You cannot ban yourself.");
  if (user.status === next) return fail(next === "banned" ? "This user is already banned." : "This user is not banned.");
  const alerts = await db.transaction(async (tx) => {
    await tx.update(users).set({ status: next }).where(eq(users.id, user.id));
    await audit(tx, admin.id, next === "banned" ? "user.ban" : "user.unban", user.id);
    return next === "banned" ? releaseCommitments(tx, user) : [];
  });
  // A ban takes effect at once: every session of that account ends
  if (next === "banned") await destroyAllSessions(user.id);
  await sendAlerts(alerts);
  await alertUser(user.id, {
    ...(next === "banned"
      ? { subject: "Your account was banned", message: user.role === "admin" ? "Your admin account was banned. Contact another admin if this is a mistake." : `Your ${user.role} account was banned and your open donations, pledges and pickups were cancelled. If this is a mistake, log in to appeal.` }
      : { subject: "Your account is active again", message: `Your ${user.role} account is active again. You can log in as before.` }),
    link: null,
  });
  refresh();
  return ok(next === "banned" ? "User banned." : "User unbanned.");
}

/** Give a donor or charity an admin account. The access key is shown once and only its hash is kept. */
export async function promoteUser(id: number): Promise<ActionResult & { accessKey?: string }> {
  const admin = await requireRole("admin");
  const user = await targetUser(id);
  if (!user || user.role === "admin") return fail("User not found.");
  if (user.status !== "active") return fail("Banned users cannot be promoted.");
  const accessKey = randomToken().slice(0, 24);
  try {
    await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(users)
        .values({
          role: "admin",
          email: user.email,
          name: user.name,
          phone: user.phone,
          // Same password as their existing account
          passwordHash: user.passwordHash,
          accessKeyHash: await hashSecret(accessKey),
          emailVerifiedAt: user.emailVerifiedAt,
        })
        .returning({ id: users.id });
      await audit(tx, admin.id, "user.promote", created.id, { fromUserId: user.id });
    });
  } catch (err) {
    if ((err as { cause?: { code?: string } }).cause?.code === "23505") return fail("An admin account with this email already exists.");
    throw err;
  }
  refresh();
  return { ok: true, message: "User promoted to admin.", accessKey };
}

export async function deleteUser(id: number): Promise<ActionResult> {
  const admin = await requireRole("admin");
  const user = await targetUser(id);
  if (!user) return fail("User not found.");
  if (user.id === admin.id) return fail("You cannot delete your own account here.");
  if (user.role === "admin") {
    const [{ admins }] = await db.select({ admins: count() }).from(users).where(and(eq(users.role, "admin"), eq(users.status, "active")));
    if (admins <= 1) return fail("The last admin cannot be removed.");
  }
  const { alerts, documents } = await db.transaction(async (tx) => {
    // Logged first: the target id stays in the log after the user is gone
    await audit(tx, admin.id, user.role === "admin" ? "admin.demote" : "user.delete", user.id, { role: user.role });
    return deleteAccount(tx, user);
  });
  await sendAlerts(alerts);
  removeDocuments(documents);
  refresh();
  return ok(user.role === "admin" ? "Admin demoted/removed." : "User deleted.");
}

// ---- Pickups ----

/** Settle a pickup the two sides could not finish: wrong codes, or nobody confirmed it. */
export async function resolvePickup(data: FormData): Promise<ActionResult> {
  const admin = await requireRole("admin");
  const parsed = resolvePickupSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { offerId, outcome, peopleFed } = parsed.data;
  const offer = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(donorOffers)
      .set({ status: outcome, pickupCode: null, ...(outcome === "Completed" ? { completedAt: new Date(), peopleFed } : {}) })
      .where(and(eq(donorOffers.id, offerId), eq(donorOffers.status, "Scheduled")))
      .returning({ donorId: donorOffers.donorId, charityId: donorOffers.charityId, foodType: donorOffers.foodType });
    if (row) await audit(tx, admin.id, `pickup.${outcome.toLowerCase()}`, row.charityId, { offerId });
    return row;
  });
  if (!offer) return fail("This offer is not waiting for a pickup.");
  const done = outcome === "Completed";
  const update = { subject: done ? "Pickup confirmed" : "Pickup cancelled", message: `An admin ${done ? "confirmed" : "cancelled"} the pickup of ${offer.foodType} (offer #${offerId}).` };
  await alertUser(offer.donorId, { ...update, link: LINKS.donorDonations });
  if (offer.charityId) await alertUser(offer.charityId, { ...update, link: LINKS.charityOffers });
  refresh();
  return ok(done ? "Pickup confirmed." : "Pickup cancelled.");
}

// ---- Complaints and appeals ----

export async function updateCase(data: FormData): Promise<ActionResult> {
  const admin = await requireRole("admin");
  const parsed = caseUpdateSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { caseId, status, outcome } = parsed.data;

  const [row] = await db
    .update(cases)
    .set({ status, outcome, handledBy: admin.id })
    .where(eq(cases.id, caseId))
    .returning({ kind: cases.kind, reporterId: cases.reporterId });
  if (!row) return fail("Case not found.");
  await audit(db, admin.id, "case.update", row.reporterId, { caseId, status });

  const [reporter] = await db.select({ role: users.role }).from(users).where(eq(users.id, row.reporterId));
  // By email too: someone appealing a ban cannot open their inbox
  await alertUser(row.reporterId, {
    subject: `Your ${row.kind} was updated`,
    message: `Your ${row.kind} is now "${status}".${outcome ? ` ${outcome}` : ""}`,
    link: reporter?.role === "charity" ? LINKS.charityReports : LINKS.donorReports,
  });
  refresh();
  return ok("Case updated.");
}
