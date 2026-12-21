import "server-only";
import { eq, and } from "drizzle-orm";
import { db } from "@/db";
import { notifications, users } from "@/db/schema";

// Pages a notification can point at
export const LINKS = {
  donorDonations: "/donor/donations",
  donorReports: "/donor/feedback",
  charityOffers: "/charity/offers",
  charityRequests: "/charity/requests",
  charityReports: "/charity/feedback",
  adminCases: "/admin/cases",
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
