import "server-only";
import { and, eq, isNull, lt, lte, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { charityProfiles, donorOffers, recurringDonations, users } from "@/db/schema";
import { emailUser, LINKS, notify } from "./notify";
import { announceOffer, canTakeFood } from "./offers";
import { addDays, formatNairobi, todayNairobi, weekdayOf } from "./time";

const donor = alias(users, "donor");

// The daily job (app/api/daily, scheduled in vercel.json). A run may be
// delivered twice, so every step first marks its rows in the database and only
// then sends messages: a repeat finds nothing left to do.
// ponytail: sends one email at a time; use a queue when a day has hundreds.

async function tell(userId: number, subject: string, message: string, link: string) {
  await notify(userId, message, link);
  await emailUser(userId, { subject, message, link });
}

/** Make today's offers from repeat donations */
export async function postRecurring(today = todayNairobi()) {
  const due = await db
    .select({ plan: recurringDonations, donorName: donor.name })
    .from(recurringDonations)
    .innerJoin(donor, eq(donor.id, recurringDonations.donorId))
    .where(
      and(
        eq(donor.status, "active"),
        sql`${weekdayOf(today)} = ANY(${recurringDonations.weekdays})`,
        or(isNull(recurringDonations.lastRunOn), lt(recurringDonations.lastRunOn, today)),
        // A chosen charity must still be able to take food; if not, skip the day
        sql`(${recurringDonations.charityId} IS NULL OR EXISTS (
          SELECT 1 FROM ${users} JOIN ${charityProfiles} ON ${charityProfiles.userId} = ${users.id}
          WHERE ${users.id} = ${recurringDonations.charityId} AND ${canTakeFood}))`,
      ),
    );
  let posted = 0;
  for (const { plan, donorName } of due) {
    const { id, donorId, charityId, foodType, description, quantity, unit, pickupAddress, area, notes, shelfLifeDays } = plan;
    const made = await db.transaction(async (tx) => {
      const claimed = await tx
        .update(recurringDonations)
        .set({ lastRunOn: today })
        .where(and(eq(recurringDonations.id, id), or(isNull(recurringDonations.lastRunOn), lt(recurringDonations.lastRunOn, today))))
        .returning({ id: recurringDonations.id });
      if (!claimed.length) return false;
      await tx.insert(donorOffers).values({ donorId, charityId, open: charityId === null, foodType, description, quantity, unit, pickupAddress, area, notes, expiry: addDays(today, shelfLifeDays) });
      return true;
    });
    if (!made) continue;
    posted++;
    await announceOffer(donorName, plan);
  }
  return posted;
}

/** Close offers nobody took before the food expired */
export async function expireOffers(today = todayNairobi()) {
  const expired = await db
    .update(donorOffers)
    .set({ status: "Expired" })
    .where(and(eq(donorOffers.status, "Pending"), lt(donorOffers.expiry, today)))
    .returning({ donorId: donorOffers.donorId, foodType: donorOffers.foodType });
  // Inbox only: there is nothing left to do about it
  for (const o of expired) await notify(o.donorId, `Your ${o.foodType} offer expired before a charity could take it.`, LINKS.donorDonations);
  return expired.length;
}

/** Warn donors once about each offer still waiting that expires within two days */
export async function warnExpiring(today = todayNairobi()) {
  const warned = await db
    .update(donorOffers)
    .set({ expiryNotifiedAt: new Date() })
    .where(and(eq(donorOffers.status, "Pending"), isNull(donorOffers.expiryNotifiedAt), lte(donorOffers.expiry, addDays(today, 2)), sql`${donorOffers.expiry} >= ${today}`))
    .returning({ donorId: donorOffers.donorId, foodType: donorOffers.foodType, open: donorOffers.open });
  for (const o of warned) {
    const tip = o.open ? "" : " You can withdraw it and offer it to every charity.";
    await tell(o.donorId, "Your food offer expires soon", `Your ${o.foodType} offer is about to expire and no charity has accepted it yet.${tip}`, LINKS.donorDonations);
  }
  return warned.length;
}

/** Remind both sides on the morning of a pickup */
export async function remindPickups(today = todayNairobi()) {
  const due = await db
    .update(donorOffers)
    .set({ reminderSentAt: new Date() })
    .where(and(eq(donorOffers.status, "Scheduled"), isNull(donorOffers.reminderSentAt), sql`(${donorOffers.pickupAt} AT TIME ZONE 'Africa/Nairobi')::date = ${today}::date`))
    .returning({ donorId: donorOffers.donorId, charityId: donorOffers.charityId, foodType: donorOffers.foodType, pickupAt: donorOffers.pickupAt, address: donorOffers.pickupAddress });
  for (const o of due) {
    const time = formatNairobi(o.pickupAt).slice(11);
    await tell(o.donorId, "Pickup today", `Your ${o.foodType} donation is collected today at ${time}. Have your pickup code ready.`, LINKS.donorDonations);
    if (o.charityId) await tell(o.charityId, "Pickup today", `Collect ${o.foodType} today at ${time} from ${o.address}. Ask the donor for the pickup code.`, LINKS.charityOffers);
  }
  return due.length;
}

/** Run every step; one failing does not stop the others, but the run is reported as failed. */
export async function runDaily() {
  const steps = { postRecurring, expireOffers, warnExpiring, remindPickups };
  const done: Record<string, number> = {};
  const failed: string[] = [];
  for (const [name, step] of Object.entries(steps)) {
    try {
      done[name] = await step();
    } catch (err) {
      console.error(`Daily job: ${name} failed`, err);
      failed.push(name);
    }
  }
  console.info("Daily job", done);
  if (failed.length) throw new Error(`Daily job steps failed: ${failed.join(", ")}`);
  return done;
}
