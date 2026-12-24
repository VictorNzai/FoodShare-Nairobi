import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { after } from "next/server";
import { db } from "@/db";
import { notifications, users } from "@/db/schema";
import { emails, sendEmail } from "@/lib/mailer";

// Pages a notification can point at
export const LINKS = {
  donorDonations: "/donor/donations",
  donorReports: "/donor/feedback",
  charityOffers: "/charity/offers",
  charityRequests: "/charity/requests",
  charityReports: "/charity/feedback",
  adminCases: "/admin/cases",
  charityProfile: "/charity/profile",
  adminCharities: "/admin/users?role=charity",
  adminPickups: "/admin/pickups",
  adminVerifications: "/admin/verifications",
} as const;

/**
 * Add a notification to a user's inbox. Never throws: a failed notification
 * must not fail the action that caused it.
 */
export async function notify(userId: number, message: string, link: string | null = null) {
  try {
    await db.insert(notifications).values({ userId, message: message.slice(0, 255), link });
  } catch (err) {
    console.error("Failed to save notification:", err);
  }
}

type Update = { subject: string; message: string; link: string | null };

/** Email a user the same update that went to their inbox. Never throws. */
export async function emailUser(userId: number, { subject, message, link }: Update) {
  try {
    const [user] = await db.select({ email: users.email }).from(users).where(and(eq(users.id, userId), isNull(users.deletedAt)));
    if (user) await sendEmail({ to: user.email, ...emails.update(subject, message, link) });
  } catch (err) {
    console.error("Email failed:", subject, err);
  }
}

/**
 * Tell a user something they should act on soon: inbox now, email once the
 * response is sent, so nobody waits for the mail server. Server Actions only.
 */
export async function alertUser(userId: number, update: Update) {
  await notify(userId, update.message, update.link);
  after(() => emailUser(userId, update));
}

/** Notify every active admin. */
export async function notifyAdmins(message: string, link: string | null = null) {
  try {
    const admins = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.role, "admin"), eq(users.status, "active")));
    if (admins.length) {
      await db.insert(notifications).values(admins.map((a) => ({ userId: a.id, message: message.slice(0, 255), link })));
    }
  } catch (err) {
    console.error("Failed to notify admins:", err);
  }
}
