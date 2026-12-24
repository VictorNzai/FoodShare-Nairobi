// Fill an empty database with sample data for trying the app.
//   npm run db:seed              (empty database only)
//   npm run db:seed -- --reset   (empties every table first; never on production)
//   npm run db:seed -- --reset --bulk   (also a year of generated users and activity)
//   add --simple for password "password123" and admin access key "admin123" (public: dev branches only)
// Refuses to run on the production branch, and on a database that already has users.
// All sample accounts share one random password, printed at the end.
import { randomBytes } from "node:crypto";
import type { Tx } from "../db";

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

// --bulk adds a year of generated activity on top; dev-style branches only
const bulk = process.argv.includes("--bulk");
const simple = process.argv.includes("--simple");
if ((bulk || simple) && (process.env.NEON_BRANCH === "production" || !process.env.NEON_BRANCH)) {
  console.error("--bulk and --simple only run on a named non-production branch (NEON_BRANCH).");
  process.exit(1);
}

const daysFromNow = (days: number) => new Date(Date.now() + days * 86_400_000);
const day = (days: number) => daysFromNow(days).toISOString().slice(0, 10);

try {
  const [{ n }] = await db.select({ n: count() }).from(s.users);
  if (n > 0) {
    console.error(`The database already has ${n} users. Seed only an empty database.`);
    process.exit(1);
  }

  const password = simple ? "password123" : randomBytes(9).toString("base64url");
  const accessKey = simple ? "admin123" : randomBytes(18).toString("base64url");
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
      { userId: hope.id, registrationNumber: "CH-2019-0142", institutionType: "Children's Home", address: "Ngong Road, Nairobi", area: "Kilimani", contact: "0700 100200", description: "Home for 60 children aged 3 to 17.", verifiedAt: daysFromNow(-60) },
      { userId: kitchen.id, registrationNumber: "CK-2021-0088", institutionType: "Community Kitchen", address: "Olympic, Kibera", area: "Kibera", contact: "0700 300400", description: "Serves 300 hot meals a day.", verifiedAt: daysFromNow(-30) },
      { userId: unverified.id, registrationNumber: "RC-2024-0007", institutionType: "Rehabilitation Center", address: "Kasarani, Nairobi" },
    ]);
    await tx.insert(s.charityVerifications).values([
      { charityId: hope.id, address: "Ngong Road, Nairobi", contact: "0700 100200", description: "Home for 60 children aged 3 to 17.", taxDocKey: "seed/hope-tax.pdf", incorporationDocKey: "seed/hope-inc.pdf", status: "approved", reviewedBy: admin.id, reviewedAt: daysFromNow(-60), submittedAt: daysFromNow(-62) },
      { charityId: kitchen.id, address: "Olympic, Kibera", contact: "0700 300400", description: "Serves 300 hot meals a day.", taxDocKey: "seed/kitchen-tax.pdf", incorporationDocKey: "seed/kitchen-inc.pdf", status: "approved", reviewedBy: admin.id, reviewedAt: daysFromNow(-30), submittedAt: daysFromNow(-31) },
      { charityId: unverified.id, address: "Kasarani, Nairobi", contact: "0700 500600", description: "Residential recovery programme for 40 adults.", taxDocKey: "seed/newdawn-tax.pdf", incorporationDocKey: "seed/newdawn-inc.pdf", submittedAt: daysFromNow(-1) },
    ]);

    const food = { pickupAddress: "Westlands, Nairobi", area: "Westlands" };
    const [completed] = await tx
      .insert(s.donorOffers)
      .values([
        { donorId: amina.id, charityId: hope.id, foodType: "Cereals", description: "Rice and maize flour", quantity: 40, unit: "kg", expiry: day(60), ...food, status: "Completed", pickupAt: daysFromNow(-10), completedAt: daysFromNow(-10), peopleFed: 60, createdAt: daysFromNow(-12) },
        { donorId: cafe.id, charityId: kitchen.id, foodType: "Baked Goods", description: "Bread and mandazi", quantity: 120, unit: "pieces", expiry: day(1), pickupAddress: "Kimathi Street, CBD", area: "CBD", status: "Pending", createdAt: daysFromNow(-1) },
        { donorId: amina.id, charityId: kitchen.id, foodType: "Vegetables", description: "Sukuma wiki and cabbages", quantity: 25, unit: "kg", expiry: day(4), ...food, status: "Scheduled", pickupAt: daysFromNow(1), pickupCode: "482913", createdAt: daysFromNow(-2) },
        { donorId: brian.id, charityId: hope.id, foodType: "Dairy", description: "Milk packets", quantity: 30, unit: "liters", expiry: day(-2), pickupAddress: "South B, Nairobi", area: "South B", status: "Pending", createdAt: daysFromNow(-6) },
        { donorId: cafe.id, charityId: hope.id, foodType: "Other", description: "Prepared lunch trays", quantity: 20, unit: "packs", expiry: day(0), pickupAddress: "Kimathi Street, CBD", area: "CBD", status: "Scheduled", pickupAt: daysFromNow(-0.2), pickupCode: "105577", createdAt: daysFromNow(-1) },
      ])
      .returning({ id: s.donorOffers.id });

    // Open donations: offered to every charity
    await tx.insert(s.donorOffers).values([
      { donorId: amina.id, open: true, foodType: "Fruits", description: "Bananas and oranges", quantity: 15, unit: "kg", expiry: day(5), ...food },
      { donorId: brian.id, open: true, charityId: kitchen.id, foodType: "Canned Foods", description: "Beans and tomatoes", quantity: 48, unit: "pieces", expiry: day(200), pickupAddress: "South B, Nairobi", area: "South B", status: "Completed", pickupAt: daysFromNow(-19), completedAt: daysFromNow(-19), peopleFed: 24, createdAt: daysFromNow(-20) },
    ]);

    const [, pledged, delivered] = await tx
      .insert(s.foodNeeds)
      .values([
        { charityId: hope.id, foodItem: "Maize flour", quantity: 50, unit: "kg", pickupLocation: "Ngong Road, Nairobi", area: "Kilimani", urgent: true, notes: "Running low this week" },
        { charityId: kitchen.id, foodItem: "Cooking oil", quantity: 20, unit: "l", pickupLocation: "Olympic, Kibera", area: "Kibera", status: "Scheduled" },
        { charityId: kitchen.id, foodItem: "Beans", quantity: 30, unit: "kg", pickupLocation: "Olympic, Kibera", area: "Kibera", status: "Completed", createdAt: daysFromNow(-15) },
      ])
      .returning({ id: s.foodNeeds.id });
    await tx.insert(s.foodNeedPledges).values([
      { foodNeedId: pledged.id, donorId: brian.id, quantity: 20, pickupLocation: "South B, Nairobi", pickupDate: day(2), contactPhone: "0722 111222" },
      { foodNeedId: delivered.id, donorId: amina.id, quantity: 30, pickupLocation: "Westlands, Nairobi", pickupDate: day(-13), contactPhone: "0712 345678", receivedAt: daysFromNow(-13) },
    ]);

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
    if (bulk) await seedBulk(tx, admin.id, passwordHash, await hashSecret(accessKey));
  });

  console.log(`Branch: ${process.env.NEON_BRANCH ?? "(unknown)"}`);
  console.log(`Password for every sample account: ${password}`);
  console.log("  Admin:    admin@foodshare.test (access key below)");
  console.log("  Donors:   amina@foodshare.test, brian@foodshare.test, cafe@foodshare.test");
  console.log("  Charities: hope@foodshare.test, kitchen@foodshare.test (verified), newdawn@foodshare.test (pending)");
  console.log(`Admin access key: ${accessKey}`);
  console.log("Pickup code for Amina's scheduled vegetables offer: 482913");
  if (bulk) console.log("Bulk accounts (same password): admin2-5@, donor001-080@, charity01-30@foodshare.test (admins use the same access key)");
} finally {
  await pool.end();
}

// A year of plausible activity. Random but valid: every row passes the schema's checks.
async function seedBulk(tx: Tx, adminId: number, passwordHash: string, accessKeyHash: string) {
  const { FOOD_CATEGORIES, UNITS, INSTITUTION_TYPES, FEEDBACK_CATEGORIES } = await import("../lib/validation");
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
  const int = (lo: number, hi: number) => lo + Math.floor(Math.random() * (hi - lo + 1));
  const chance = (p: number) => Math.random() < p;
  const code = () => String(int(0, 999_999)).padStart(6, "0");
  const insert = async <T,>(table: Parameters<Tx["insert"]>[0], rows: T[]) => {
    for (let i = 0; i < rows.length; i += 500) await tx.insert(table).values(rows.slice(i, i + 500) as never);
  };
  const first = ["Wanjiku", "Otieno", "Achieng", "Kamau", "Njeri", "Mwangi", "Akinyi", "Kiprop", "Chebet", "Mutua", "Wambui", "Omondi", "Nyambura", "Kipchoge", "Atieno", "Karanja", "Moraa", "Ndungu", "Jepkosgei", "Musyoka"];
  const last = ["Kariuki", "Odhiambo", "Wafula", "Njoroge", "Kimani", "Ochieng", "Mutiso", "Koech", "Gitau", "Owino", "Macharia", "Barasa", "Chege", "Rotich", "Nyaga"];
  const businesses = ["Bakery", "Supermarket", "Hotel", "Restaurant", "Caterers", "Grocers", "Butchery", "Cafe"];
  const areas = ["Westlands", "Kilimani", "Lavington", "South B", "South C", "Karen", "Kasarani", "Embakasi", "Eastleigh", "Parklands", "Langata", "Ruaka", "Rongai", "Kileleshwa", "Upper Hill", "CBD", "Githurai", "Kawangware", "Mathare", "Kibera"];
  const place = () => `${pick(areas)}, Nairobi`;
  const spot = () => { const area = pick(areas); return { pickupAddress: `${area}, Nairobi`, area }; };
  const phone = () => `07${int(10, 99)} ${int(100000, 999999)}`;
  const foods: Record<string, string[]> = {
    Cereals: ["Rice", "Maize flour", "Wheat flour", "Oats"], Vegetables: ["Sukuma wiki", "Cabbages", "Tomatoes", "Carrots", "Onions"],
    Fruits: ["Bananas", "Mangoes", "Oranges", "Avocados", "Pineapples"], Dairy: ["Milk", "Yoghurt", "Cheese"], "Baked Goods": ["Bread", "Mandazi", "Cakes", "Chapati"],
    "Canned Foods": ["Beans", "Tomato paste", "Tuna", "Sweetcorn"], "Meat & Poultry": ["Chicken", "Beef", "Sausages"], Other: ["Prepared meals", "Cooking oil", "Sugar"],
  };

  // Users: 4 more admins, 80 donors (2 banned), 30 charities (20 verified, 6 pending, 4 rejected)
  const user = (role: "admin" | "donor" | "charity", name: string, email: string, extra = {}) => ({ role, name, email, phone: phone(), passwordHash, createdAt: daysFromNow(-int(1, 365)), ...(chance(0.7) ? { emailVerifiedAt: new Date() } : {}), ...extra });
  const admins = await tx.insert(s.users).values([2, 3, 4, 5].map((n) => user("admin", `${pick(first)} ${pick(last)}`, `admin${n}@foodshare.test`, { accessKeyHash, emailVerifiedAt: new Date() }))).returning({ id: s.users.id });
  const donors = await tx.insert(s.users).values(Array.from({ length: 80 }, (_, i) => {
    const n = String(i + 1).padStart(3, "0");
    return user("donor", i % 4 === 3 ? `${pick(last)} ${pick(businesses)}` : `${pick(first)} ${pick(last)}`, `donor${n}@foodshare.test`, i % 27 === 26 ? { status: "banned" } : {});
  })).returning({ id: s.users.id, name: s.users.name, status: s.users.status });
  const charities = await tx.insert(s.users).values(Array.from({ length: 30 }, (_, i) => {
    const type = INSTITUTION_TYPES[i % 3];
    return user("charity", `${pick(areas)} ${type === "Community Kitchen" ? "Community Kitchen" : type === "Children's Home" ? "Children's Home" : "Recovery Centre"} ${i + 1}`, `charity${String(i + 1).padStart(2, "0")}@foodshare.test`);
  })).returning({ id: s.users.id, name: s.users.name });
  const reviewers = [adminId, ...admins.map((a) => a.id)];
  const verified = charities.slice(0, 20), pending = charities.slice(20, 26), rejected = charities.slice(26);
  const activeDonors = donors.filter((d) => d.status === "active");

  await insert(s.charityProfiles, charities.map((c, i) => {
    const address = place();
    return { userId: c.id, registrationNumber: `NB-${2015 + (i % 10)}-${String(1000 + i)}`, institutionType: INSTITUTION_TYPES[i % 3], address, area: address.split(",")[0], contact: phone(), description: `Supports ${int(30, 400)} people in ${address.split(",")[0]}.`, ...(i < 20 ? { verifiedAt: daysFromNow(-int(30, 300)) } : {}) };
  }));
  const verification = (c: { id: number }, status: "approved" | "pending" | "rejected", ago: number) => ({
    charityId: c.id, address: place(), contact: phone(), description: "Registered charity serving Nairobi residents.", taxDocKey: `seed/${c.id}-tax.pdf`, incorporationDocKey: `seed/${c.id}-inc.pdf`, status, submittedAt: daysFromNow(-ago),
    ...(status === "pending" ? {} : { reviewedBy: pick(reviewers), reviewedAt: daysFromNow(-ago + 1) }),
  });
  await insert(s.charityVerifications, [...verified.map((c) => verification(c, "approved", int(31, 300))), ...pending.map((c) => verification(c, "pending", int(0, 10))), ...rejected.map((c) => verification(c, "rejected", int(5, 60)))]);

  // 700 offers over the past year; old ones are settled, recent ones still open
  const offers = Array.from({ length: 700 }, () => {
    const age = int(0, 365), category = pick(FOOD_CATEGORIES), created = daysFromNow(-age - Math.random());
    const status = age > 10 ? (chance(0.75) ? "Completed" : chance(0.6) ? "Denied" : "Expired") : pick(["Pending", "Pending", "Scheduled", "Completed", "Denied"] as const);
    const pickupAt = daysFromNow(-age + int(1, 3) + 0.4);
    return {
      donorId: pick(activeDonors).id, charityId: pick(verified).id, foodType: category, description: `${pick(foods[category])} - ${pick(["surplus stock", "end of day", "near expiry", "event leftovers", "overstock"])}`,
      quantity: int(2, 200), unit: pick(UNITS), expiry: day(-age + int(1, 30)), ...spot(), status, createdAt: created,
      ...(status === "Scheduled" ? { pickupAt, pickupCode: code() } : {}),
      ...(status === "Completed" ? { pickupAt, completedAt: pickupAt, peopleFed: int(5, 300) } : {}),
    };
  });
  await insert(s.donorOffers, offers);
  const offerIds = await tx.select({ id: s.donorOffers.id, donorId: s.donorOffers.donorId, charityId: s.donorOffers.charityId, status: s.donorOffers.status }).from(s.donorOffers);

  // 300 open donations
  await insert(s.donorOffers, Array.from({ length: 300 }, () => {
    const age = int(0, 365), category = pick(FOOD_CATEGORIES), taken = age > 5 && chance(0.8), pickupAt = daysFromNow(-age + 1);
    const expiry = day(-age + int(2, 60));
    const status = taken ? "Completed" : expiry < day(0) ? "Expired" : "Pending";
    return { donorId: pick(activeDonors).id, open: true, foodType: category, description: pick(foods[category]), quantity: int(1, 150), unit: pick(UNITS), expiry, ...spot(), createdAt: daysFromNow(-age), status: status as "Completed" | "Expired" | "Pending", ...(taken ? { charityId: pick(verified).id, pickupAt, completedAt: pickupAt, peopleFed: int(5, 200) } : {}) };
  }));

  // 200 needs; Scheduled and Completed ones are covered by one pledge
  const needs = await tx.insert(s.foodNeeds).values(Array.from({ length: 200 }, () => {
    const age = int(0, 365), category = pick(FOOD_CATEGORIES);
    return { charityId: pick(verified).id, foodItem: pick(foods[category]), quantity: int(5, 300), unit: pick(["kg", "l"] as const), pickupLocation: place(), area: pick(areas), urgent: chance(0.2), notes: chance(0.4) ? pick(["Running low this week", "For our weekend feeding programme", "Any amount helps", "Needed before school opens"]) : null,
      status: age > 20 ? pick(["Completed", "Completed", "Pending"] as const) : pick(["Pending", "Pending", "Scheduled"] as const), createdAt: daysFromNow(-age) };
  })).returning({ id: s.foodNeeds.id, status: s.foodNeeds.status, quantity: s.foodNeeds.quantity, createdAt: s.foodNeeds.createdAt });
  await insert(s.foodNeedPledges, needs.filter((n) => n.status !== "Pending").map((n) => ({ foodNeedId: n.id, donorId: pick(activeDonors).id, quantity: n.quantity, ...(n.status === "Completed" ? { receivedAt: n.createdAt } : {}), pickupLocation: place(), pickupDate: day(int(1, 7)), contactPhone: phone() })));

  const everyone = [...activeDonors, ...charities];
  await insert(s.feedback, Array.from({ length: 180 }, () => ({
    userId: pick(everyone).id, category: pick(FEEDBACK_CATEGORIES), rating: chance(0.85) ? int(2, 5) : null, createdAt: daysFromNow(-int(0, 365)),
    comment: pick(["Pickup was smooth, thank you!", "The app is easy to use.", "Please add SMS alerts.", "The charity never confirmed my offer.", "Great initiative for Nairobi.", "Could you add a map view?", "The page was slow to load today.", "Love seeing how many people were fed."]),
  })));
  const denied = offerIds.filter((o) => o.status === "Denied");
  await insert(s.cases, Array.from({ length: 40 }, (_, i) => {
    const status = pick(["Open", "Open", "In Review", "Resolved", "Dismissed"] as const), done = status === "Resolved" || status === "Dismissed";
    const base = i % 3 === 0 && denied.length
      ? (() => { const o = pick(denied); return { kind: "appeal" as const, reporterId: o.charityId, offerId: o.id, description: "We were unable to collect in time and would like this reviewed." }; })()
      : { kind: "complaint" as const, reporterId: pick(activeDonors).id, description: pick(["My offer expired before anyone answered.", "The charity was rude at pickup.", "Pickup was missed twice.", "I was asked for payment at pickup."]) };
    return { ...base, status, createdAt: daysFromNow(-int(0, 120)), ...(done ? { handledBy: pick(reviewers), outcome: status === "Resolved" ? "Contacted both parties; resolved." : "No evidence of a problem." } : {}) };
  }));
  await insert(s.notifications, Array.from({ length: 300 }, () => {
    const o = pick(offerIds);
    return { userId: o.donorId, message: `Your offer #${o.id} is now ${o.status}.`, link: "/donor/donations", createdAt: daysFromNow(-int(0, 60)), ...(chance(0.6) ? { readAt: new Date() } : {}) };
  }));
  console.log(`Bulk: 4 admins, ${donors.length} donors, ${charities.length} charities, ${offers.length} direct offers, 300 open donations, ${needs.length} needs, 180 feedback, 40 cases, 300 notifications.`);
}
