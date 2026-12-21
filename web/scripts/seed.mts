// Fill an empty database with sample data for trying the app.
//   npm run db:seed              (empty database only)
//   npm run db:seed -- --reset   (empties every table first; never on production)
// Refuses to run on the production branch, and on a database that already has users.
// All sample accounts share one random password, printed at the end.
import { randomBytes } from "node:crypto";

try {
  process.loadEnvFile(".env.local");
} catch {}

if (process.env.NEON_BRANCH === "production" && process.env.SEED_PRODUCTION !== "1") {
  console.error("This is the production branch. Set SEED_PRODUCTION=1 if you really want sample data there.");
  process.exit(1);
}

const { db, pool } = await import("../db");
const s = await import("../db/schema");
const { hashSecret } = await import("../lib/password");
const { count, sql } = await import("drizzle-orm");

if (process.argv.includes("--reset")) {
  if (process.env.NEON_BRANCH === "production" || !process.env.NEON_BRANCH) {
    console.error("--reset only runs on a named non-production branch (NEON_BRANCH).");
    process.exit(1);
  }
  const { rows } = await db.execute(sql`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`);
  const tables = rows.map((r) => `"${String(r.tablename)}"`).join(", ");
  await db.execute(sql.raw(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`));
  console.log(`Emptied ${rows.length} tables on branch ${process.env.NEON_BRANCH}.`);
}

const daysFromNow = (days: number) => new Date(Date.now() + days * 86_400_000);
const day = (days: number) => daysFromNow(days).toISOString().slice(0, 10);

try {
  const [{ n }] = await db.select({ n: count() }).from(s.users);
  if (n > 0) {
    console.error(`The database already has ${n} users. Seed only an empty database.`);
    process.exit(1);
  }

  const password = randomBytes(9).toString("base64url");
  const accessKey = randomBytes(18).toString("base64url");
  const passwordHash = await hashSecret(password);

  await db.transaction(async (tx) => {
    const insertUsers = (rows: Array<Omit<typeof s.users.$inferInsert, "passwordHash">>) =>
      tx.insert(s.users).values(rows.map((r) => ({ ...r, passwordHash }))).returning({ id: s.users.id, email: s.users.email });

    const [admin] = await insertUsers([
      { role: "admin", name: "Grace Wanjiru", email: "admin@foodshare.test", accessKeyHash: await hashSecret(accessKey), emailVerifiedAt: new Date() },
    ]);
    const [amina, brian, cafe] = await insertUsers([
      { role: "donor", name: "Amina Hassan", email: "amina@foodshare.test", phone: "0712 345678", emailVerifiedAt: new Date() },
      { role: "donor", name: "Brian Otieno", email: "brian@foodshare.test", phone: "0722 111222" },
      { role: "donor", name: "Java Corner Cafe", email: "cafe@foodshare.test", phone: "0733 444555", emailVerifiedAt: new Date() },
    ]);
    const [hope, kitchen, unverified] = await insertUsers([
      { role: "charity", name: "Hope Children's Home", email: "hope@foodshare.test", phone: "0700 100200" },
      { role: "charity", name: "Kibera Community Kitchen", email: "kitchen@foodshare.test", phone: "0700 300400" },
      { role: "charity", name: "New Dawn Rehab Centre", email: "newdawn@foodshare.test", phone: "0700 500600" },
    ]);

    await tx.insert(s.charityProfiles).values([
      { userId: hope.id, registrationNumber: "CH-2019-0142", institutionType: "Children's Home", address: "Ngong Road, Nairobi", contact: "0700 100200", description: "Home for 60 children aged 3 to 17.", verifiedAt: daysFromNow(-60) },
      { userId: kitchen.id, registrationNumber: "CK-2021-0088", institutionType: "Community Kitchen", address: "Olympic, Kibera", contact: "0700 300400", description: "Serves 300 hot meals a day.", verifiedAt: daysFromNow(-30) },
      { userId: unverified.id, registrationNumber: "RC-2024-0007", institutionType: "Rehabilitation Center", address: "Kasarani, Nairobi" },
    ]);
    await tx.insert(s.charityVerifications).values([
      { charityId: hope.id, address: "Ngong Road, Nairobi", contact: "0700 100200", description: "Home for 60 children aged 3 to 17.", taxDocKey: "seed/hope-tax.pdf", incorporationDocKey: "seed/hope-inc.pdf", status: "approved", reviewedBy: admin.id, reviewedAt: daysFromNow(-60), submittedAt: daysFromNow(-62) },
      { charityId: kitchen.id, address: "Olympic, Kibera", contact: "0700 300400", description: "Serves 300 hot meals a day.", taxDocKey: "seed/kitchen-tax.pdf", incorporationDocKey: "seed/kitchen-inc.pdf", status: "approved", reviewedBy: admin.id, reviewedAt: daysFromNow(-30), submittedAt: daysFromNow(-31) },
      { charityId: unverified.id, address: "Kasarani, Nairobi", contact: "0700 500600", description: "Residential recovery programme for 40 adults.", taxDocKey: "seed/newdawn-tax.pdf", incorporationDocKey: "seed/newdawn-inc.pdf", submittedAt: daysFromNow(-1) },
    ]);

    const food = { pickupAddress: "Westlands, Nairobi" };
    const [completed] = await tx
      .insert(s.donorOffers)
      .values([
        { donorId: amina.id, charityId: hope.id, foodType: "Cereals", description: "Rice and maize flour", quantity: 40, unit: "kg", expiry: day(60), ...food, status: "Completed", pickupAt: daysFromNow(-10), completedAt: daysFromNow(-10), peopleFed: 60, createdAt: daysFromNow(-12) },
        { donorId: cafe.id, charityId: kitchen.id, foodType: "Baked Goods", description: "Bread and mandazi", quantity: 120, unit: "pieces", expiry: day(1), pickupAddress: "Kimathi Street, CBD", status: "Pending", createdAt: daysFromNow(-1) },
        { donorId: amina.id, charityId: kitchen.id, foodType: "Vegetables", description: "Sukuma wiki and cabbages", quantity: 25, unit: "kg", expiry: day(4), ...food, status: "Scheduled", pickupAt: daysFromNow(1), pickupCode: "482913", createdAt: daysFromNow(-2) },
        { donorId: brian.id, charityId: hope.id, foodType: "Dairy", description: "Milk packets", quantity: 30, unit: "liters", expiry: day(-2), pickupAddress: "South B, Nairobi", status: "Pending", createdAt: daysFromNow(-6) },
        { donorId: cafe.id, charityId: hope.id, foodType: "Other", description: "Prepared lunch trays", quantity: 20, unit: "packs", expiry: day(0), pickupAddress: "Kimathi Street, CBD", status: "Scheduled", pickupAt: daysFromNow(-0.2), pickupCode: "105577", createdAt: daysFromNow(-1) },
      ])
      .returning({ id: s.donorOffers.id });

    await tx.insert(s.foodDonations).values([
      { donorId: amina.id, category: "Fruits", description: "Bananas and oranges", quantity: 15, unit: "kg", expiry: day(5), ...food },
      { donorId: brian.id, category: "Canned Foods", description: "Beans and tomatoes", quantity: 48, unit: "pieces", expiry: day(200), pickupAddress: "South B, Nairobi", status: "Delivered", charityId: kitchen.id, createdAt: daysFromNow(-20) },
    ]);

    const [, pledged] = await tx
      .insert(s.foodNeeds)
      .values([
        { charityId: hope.id, foodItem: "Maize flour", quantity: 50, unit: "kg", pickupLocation: "Ngong Road, Nairobi", urgent: true, notes: "Running low this week" },
        { charityId: kitchen.id, foodItem: "Cooking oil", quantity: 20, unit: "l", pickupLocation: "Olympic, Kibera", status: "Scheduled" },
        { charityId: kitchen.id, foodItem: "Beans", quantity: 30, unit: "kg", pickupLocation: "Olympic, Kibera", status: "Completed", createdAt: daysFromNow(-15) },
      ])
      .returning({ id: s.foodNeeds.id });
    await tx.insert(s.foodNeedPledges).values({ foodNeedId: pledged.id, donorId: brian.id, pickupLocation: "South B, Nairobi", pickupDate: day(2), contactPhone: "0722 111222" });

    await tx.insert(s.feedback).values([
      { userId: amina.id, category: "Compliment", rating: 5, comment: "Pickup was quick and the charity was lovely." },
      { userId: kitchen.id, category: "Feature Request", rating: 4, comment: "Would like SMS alerts for new offers." },
      { userId: brian.id, category: "Other", comment: "How do I change my phone number?" },
    ]);
    await tx.insert(s.cases).values({ kind: "complaint", reporterId: brian.id, description: "My milk offer expired before anyone answered.", status: "Open" });
    await tx.insert(s.notifications).values([
      { userId: amina.id, message: "Hope Children's Home collected your Cereals donation. It helped feed 60 people. Thank you!", link: "/donor/donations" },
      { userId: admin.id, message: "New Dawn Rehab Centre submitted documents for verification.", link: "/admin/verifications" },
    ]);
    console.log(`Seeded sample data (completed offer #${completed.id}).`);
  });

  console.log(`Branch: ${process.env.NEON_BRANCH ?? "(unknown)"}`);
  console.log(`Password for every sample account: ${password}`);
  console.log("  Admin:    admin@foodshare.test (access key below)");
  console.log("  Donors:   amina@foodshare.test, brian@foodshare.test, cafe@foodshare.test");
  console.log("  Charities: hope@foodshare.test, kitchen@foodshare.test (verified), newdawn@foodshare.test (pending)");
  console.log(`Admin access key: ${accessKey}`);
  console.log("Pickup code for Amina's scheduled vegetables offer: 482913");
} finally {
  await pool.end();
}
