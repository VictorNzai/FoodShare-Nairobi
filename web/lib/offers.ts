import "server-only";
import { and, eq, isNotNull, ne } from "drizzle-orm";
import { db } from "@/db";
import { charityProfiles, notifications, users } from "@/db/schema";
import { formatQuantity } from "./format";
import { emails, sendEmail } from "./mailer";
import { emailUser, LINKS, notify } from "./notify";

type NewOffer = { charityId: number | null; foodType: string; quantity: number; unit: string; area: string | null };

/** Verified, active charities: the only ones that can take food */
export const canTakeFood = and(eq(users.role, "charity"), eq(users.status, "active"), isNotNull(charityProfiles.verifiedAt));

/**
 * Tell charities about food they can take. A direct offer goes to its charity;
 * an open one goes to every verified charity's inbox, and by email only to
 * those in the same area, or whose area (or the food's) is not known. Never throws.
 * `exceptCharity` has just given the food up, so it is not told.
 */
export async function announceOffer(donorName: string, offer: NewOffer, exceptCharity?: number) {
  const food = `${formatQuantity(offer.quantity, offer.unit)} of ${offer.foodType}`;
  if (offer.charityId) {
    const update = { subject: "New food offer", message: `${donorName} offered ${food}.`, link: LINKS.charityOffers };
    await notify(offer.charityId, update.message, update.link);
    await emailUser(offer.charityId, update);
    return;
  }
  const message = `${donorName} is giving away ${food}${offer.area ? ` in ${offer.area}` : ""}. The first charity to claim it collects it.`;
  try {
    const charities = await db
      .select({ id: users.id, email: users.email, area: charityProfiles.area })
      .from(users)
      .innerJoin(charityProfiles, eq(charityProfiles.userId, users.id))
      .where(and(canTakeFood, exceptCharity ? ne(users.id, exceptCharity) : undefined));
    if (!charities.length) return;
    await db.insert(notifications).values(charities.map((c) => ({ userId: c.id, message: message.slice(0, 255), link: LINKS.charityOffers })));
    const nearby = charities.filter((c) => !offer.area || !c.area || c.area === offer.area).map((c) => c.email);
    if (nearby.length) await sendEmail({ bcc: nearby, ...emails.update("Food available to collect", message, LINKS.charityOffers) });
  } catch (err) {
    console.error("Failed to announce an open donation:", err);
  }
}
