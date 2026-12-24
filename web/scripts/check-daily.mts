// Checks the daily job against a dev branch: npm run check:daily
// Makes its own users, runs each step twice (a run may be delivered twice), then deletes them.
// The steps also process other due rows on the branch, as the real job would.
import assert from "node:assert/strict";

process.loadEnvFile(".env.local");
if (!process.env.NEON_BRANCH || process.env.NEON_BRANCH === "production") throw new Error("Dev branches only");
// Never send real email from a check
delete process.env.EMAIL_USER;
console.info = () => {};

const { db, pool } = await import("../db");
const s = await import("../db/schema");
const { and, eq, inArray } = await import("drizzle-orm");
const { chaseOverdue, expireOffers, postRecurring, remindPickups, remindPledges, warnExpiring } = await import("../lib/daily");
const { addDays, todayNairobi, weekdayOf } = await import("../lib/time");

const today = todayNairobi();
const tag = `daily-${Date.now()}`;
const [donor, charity, unverified] = await db
  .insert(s.users)
  .values([
    { role: "donor", name: "Daily Donor", email: `${tag}@foodshare.test`, passwordHash: "x" },
    { role: "charity", name: "Daily Charity", email: `${tag}@foodshare.test`, passwordHash: "x" },
    { role: "charity", name: "Daily Unverified", email: `${tag}-2@foodshare.test`, passwordHash: "x" },
  ])
  .returning({ id: s.users.id });
try {
  await db.insert(s.charityProfiles).values([
    { userId: charity.id, registrationNumber: "D-1", institutionType: "Community Kitchen", area: "Kibera", verifiedAt: new Date() },
    { userId: unverified.id, registrationNumber: "D-2", institutionType: "Community Kitchen" },
  ]);
  const food = { donorId: donor.id, foodType: "Fruits", quantity: 5, unit: "kg", pickupAddress: "x", area: "Kibera" };
  const plan = { ...food, shelfLifeDays: 3, weekdays: [weekdayOf(today)], lastRunOn: addDays(today, -7) };
  await db.insert(s.recurringDonations).values([
    { ...plan, description: "open plan" },
    { ...plan, description: "direct plan", charityId: charity.id },
    { ...plan, description: "unverified charity", charityId: unverified.id },
    { ...plan, description: "other day", weekdays: [(weekdayOf(today) + 1) % 7] },
    { ...plan, description: "already ran", lastRunOn: today },
  ]);
  await db.insert(s.donorOffers).values([
    { ...food, open: true, description: "expired", expiry: addDays(today, -1) },
    { ...food, open: true, description: "last day", expiry: today },
    { ...food, open: true, description: "later", expiry: addDays(today, 9) },
    { ...food, charityId: charity.id, description: "pickup today", expiry: addDays(today, 9), status: "Scheduled", pickupAt: new Date(`${today}T23:00:00+03:00`), pickupCode: "123456" },
    { ...food, charityId: charity.id, description: "pickup yesterday", expiry: addDays(today, 9), status: "Scheduled", pickupAt: new Date(`${addDays(today, -1)}T23:30:00+03:00`), pickupCode: "123456" },
    { ...food, charityId: charity.id, description: "pickup tomorrow", expiry: addDays(today, 9), status: "Scheduled", pickupAt: new Date(`${addDays(today, 1)}T00:30:00+03:00`), pickupCode: "123456" },
  ]);
  const [need] = await db.insert(s.foodNeeds).values({ charityId: charity.id, foodItem: "Beans", quantity: 30, unit: "kg", pickupLocation: "Kibera" }).returning({ id: s.foodNeeds.id });
  const pledge = { foodNeedId: need.id, donorId: donor.id, quantity: 5, pickupLocation: "x", contactPhone: "0700" };
  await db.insert(s.foodNeedPledges).values([
    { ...pledge, pickupDate: today },
    { ...pledge, pickupDate: addDays(today, -1) },
    { ...pledge, pickupDate: addDays(today, 1) },
    { ...pledge, pickupDate: addDays(today, -1), receivedAt: new Date() },
  ]);
  for (let run = 0; run < 2; run++) {
    await postRecurring();
    await expireOffers();
    await warnExpiring();
    await remindPickups();
    await remindPledges();
    await chaseOverdue();
  }
  const offers = await db.select().from(s.donorOffers).where(eq(s.donorOffers.donorId, donor.id));
  const named = (d: string) => offers.filter((o) => o.description === d);
  assert.equal(named("open plan").length, 1, "an open plan posts once");
  assert.equal(named("open plan")[0].open, true);
  assert.equal(named("open plan")[0].expiry, addDays(today, 3));
  assert.equal(named("direct plan").length, 1, "a direct plan posts once");
  assert.equal(named("direct plan")[0].charityId, charity.id);
  for (const d of ["unverified charity", "other day", "already ran"]) assert.equal(named(d).length, 0, `${d} must not post`);
  assert.equal(named("expired")[0].status, "Expired");
  assert.equal(named("last day")[0].status, "Pending", "food is still good on its expiry date");
  assert.ok(named("last day")[0].expiryNotifiedAt);
  assert.equal(named("later")[0].expiryNotifiedAt, null);
  assert.ok(named("pickup today")[0].reminderSentAt);
  assert.equal(named("pickup tomorrow")[0].reminderSentAt, null, "00:30 tomorrow in Nairobi is still today in UTC");
  const inbox = await db.select().from(s.notifications).where(and(inArray(s.notifications.userId, [donor.id, charity.id])));
  const count = (id: number, text: string) => inbox.filter((n) => n.userId === id && n.message.includes(text)).length;
  assert.equal(count(donor.id, "expired before"), 1);
  assert.equal(count(donor.id, "about to expire"), 1);
  assert.equal(count(donor.id, "collected today"), 1);
  assert.equal(count(donor.id, "Today you promised"), 1, "only the pledge due today");
  assert.equal(count(charity.id, "promised to bring"), 1);
  assert.equal(count(charity.id, "was due to bring"), 1, "a received pledge is not chased");
  assert.equal(count(donor.id, "You were due to bring"), 1);
  assert.equal(count(charity.id, "The pickup time for"), 1, "only yesterday's pickup");
  assert.equal(count(donor.id, "If nobody came"), 1);
  assert.equal(count(charity.id, "Collect Fruits today"), 1);
  assert.equal(count(charity.id, "giving away"), 1);
  assert.equal(count(charity.id, "offered 5 kg"), 1);
  console.log("Daily job: all checks passed");
} finally {
  await db.delete(s.users).where(inArray(s.users.id, [donor.id, charity.id, unverified.id]));
  await pool.end();
}
