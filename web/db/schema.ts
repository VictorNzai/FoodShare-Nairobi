// FoodShare database schema (Postgres on Neon). Migrations are generated from
// this file with `npm run db:generate` and applied with `npm run db:migrate`.
//
// Conventions:
// - Every table has an integer identity id, created_at, and updated_at where rows change.
// - Times are timestamptz (stored UTC). Kenya has no daylight saving, so a time a
//   user types is read as +03:00 (see lib/time.ts).
// - Statuses are Postgres enums: the database rejects a typo, not the app.
// - Every foreign key has an index. Rows a user owns go when the user is deleted.
// - Secrets (passwords, access keys, session tokens, reset and verification
//   codes) are stored only as hashes.

import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
const id = () => integer("id").primaryKey().generatedByDefaultAsIdentity();
// Quantities: up to 99,999,999.99 of a unit
const quantity = () => numeric("quantity", { precision: 10, scale: 2, mode: "number" }).notNull();

export const userRole = pgEnum("user_role", ["donor", "charity", "admin"]);
export const accountStatus = pgEnum("account_status", ["active", "banned"]);
export const tokenPurpose = pgEnum("token_purpose", ["password_reset", "email_verification"]);
export const offerStatus = pgEnum("offer_status", ["Pending", "Scheduled", "Completed", "Denied", "Cancelled", "Expired"]);
export const needStatus = pgEnum("need_status", ["Pending", "Scheduled", "Completed"]);
export const verificationStatus = pgEnum("verification_status", ["pending", "approved", "rejected"]);
export const caseKind = pgEnum("case_kind", ["complaint", "appeal"]);
export const caseStatus = pgEnum("case_status", ["Open", "In Review", "Resolved", "Dismissed"]);

// ---- People ----

export const users = pgTable(
  "users",
  {
    id: id(),
    role: userRole("role").notNull(),
    // Stored lowercased, so the unique index is case-insensitive
    email: text("email").notNull(),
    // Full name for donors and admins, organisation name for charities
    name: text("name").notNull(),
    phone: text("phone"),
    passwordHash: text("password_hash").notNull(),
    // Admins also log in with an access key
    accessKeyHash: text("access_key_hash"),
    status: accountStatus("status").notNull().default("active"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    // Set when an account with completed donations is deleted: its personal details
    // are erased, but the row stays so the other side keeps its history
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // One account per email for each role, as before (a person may be a donor and a charity)
    uniqueIndex("users_role_email_key").on(t.role, t.email),
    check("users_email_lowercase", sql`${t.email} = lower(${t.email})`),
    check("users_name_not_blank", sql`length(trim(${t.name})) > 0`),
    check("users_admin_has_key", sql`(${t.role} = 'admin') = (${t.accessKeyHash} IS NOT NULL)`),
  ],
);

export const charityProfiles = pgTable("charity_profiles", {
  userId: integer("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  registrationNumber: text("registration_number").notNull(),
  institutionType: text("institution_type").notNull(),
  address: text("address"),
  area: text("area"),
  contact: text("contact"),
  description: text("description"),
  // Set when an admin approves the charity's documents
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  updatedAt: updatedAt(),
});

// ---- Authentication ----

// The cookie holds a random token; only its SHA-256 is stored, so a leaked
// database cannot be used to sign in. Deleting a row signs that device out.
export const sessions = pgTable(
  "sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_id_idx").on(t.userId), index("sessions_expires_at_idx").on(t.expiresAt)],
);

// Password reset links and email verification codes
export const authTokens = pgTable(
  "auth_tokens",
  {
    id: id(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    purpose: tokenPurpose("purpose").notNull(),
    tokenHash: text("token_hash").notNull(),
    // Wrong guesses; the token is refused after a few
    attempts: smallint("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("auth_tokens_token_hash_key").on(t.tokenHash),
    index("auth_tokens_user_purpose_idx").on(t.userId, t.purpose),
  ],
);

// Fixed-window counters for login, signup, reset and code requests
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  hits: integer("hits").notNull(),
  windowEndsAt: timestamp("window_ends_at", { withTimezone: true }).notNull(),
});

// ---- Food ----

// Food a donor offers, to one charity or to all of them (open: charity_id stays
// null until a charity claims it). The charity accepts with a pickup time, then
// confirms collection with the donor's pickup code.
export const donorOffers = pgTable(
  "donor_offers",
  {
    id: id(),
    donorId: integer("donor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    charityId: integer("charity_id").references(() => users.id, { onDelete: "cascade" }),
    // Offered to every verified charity, not to a chosen one
    open: boolean("open").notNull().default(false),
    foodType: text("food_type").notNull(),
    description: text("description").notNull(),
    quantity: quantity(),
    unit: text("unit").notNull(),
    expiry: date("expiry").notNull(),
    pickupAddress: text("pickup_address").notNull(),
    // Part of Nairobi (lib/validation AREAS); shown before the address is shared
    area: text("area"),
    notes: text("notes"),
    status: offerStatus("status").notNull().default("Pending"),
    pickupAt: timestamp("pickup_at", { withTimezone: true }),
    pickupCode: text("pickup_code"),
    pickupCodeAttempts: smallint("pickup_code_attempts").notNull().default(0),
    peopleFed: integer("people_fed"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    expiryNotifiedAt: timestamp("expiry_notified_at", { withTimezone: true }),
    reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),
    // Both sides were asked what happened to a pickup whose day passed
    overdueNotifiedAt: timestamp("overdue_notified_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("donor_offers_donor_id_idx").on(t.donorId),
    index("donor_offers_charity_id_idx").on(t.charityId),
    index("donor_offers_status_idx").on(t.status),
    check("donor_offers_direct_has_charity", sql`${t.open} OR ${t.charityId} IS NOT NULL`),
    check("donor_offers_claimed_has_charity", sql`${t.status} NOT IN ('Scheduled', 'Completed') OR ${t.charityId} IS NOT NULL`),
    check("donor_offers_quantity_positive", sql`${t.quantity} > 0`),
    check("donor_offers_people_fed_nonneg", sql`${t.peopleFed} IS NULL OR ${t.peopleFed} >= 0`),
    check("donor_offers_pickup_code_format", sql`${t.pickupCode} IS NULL OR ${t.pickupCode} ~ '^[0-9]{6}$'`),
    check(
      "donor_offers_scheduled_has_pickup",
      sql`${t.status} NOT IN ('Scheduled', 'Completed') OR ${t.pickupAt} IS NOT NULL OR ${t.completedAt} IS NOT NULL`,
    ),
  ],
);

// A donation the donor repeats on chosen weekdays. The daily job turns each one
// into an ordinary offer (see lib/daily.ts).
export const recurringDonations = pgTable(
  "recurring_donations",
  {
    id: id(),
    donorId: integer("donor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // Null: offered to every verified charity
    charityId: integer("charity_id").references(() => users.id, { onDelete: "cascade" }),
    foodType: text("food_type").notNull(),
    description: text("description").notNull(),
    quantity: quantity(),
    unit: text("unit").notNull(),
    // Days between posting and expiry
    shelfLifeDays: integer("shelf_life_days").notNull(),
    pickupAddress: text("pickup_address").notNull(),
    area: text("area"),
    notes: text("notes"),
    // 0 is Sunday, 6 is Saturday, in Nairobi
    weekdays: smallint("weekdays").array().notNull(),
    // The last Nairobi day an offer was made, so a day never runs twice
    lastRunOn: date("last_run_on"),
    createdAt: createdAt(),
  },
  (t) => [
    index("recurring_donations_donor_id_idx").on(t.donorId),
    index("recurring_donations_charity_id_idx").on(t.charityId),
    check("recurring_donations_quantity_positive", sql`${t.quantity} > 0`),
    check("recurring_donations_shelf_life_nonneg", sql`${t.shelfLifeDays} >= 0`),
    check("recurring_donations_has_weekday", sql`cardinality(${t.weekdays}) > 0`),
  ],
);

// What a charity needs; donors pledge to bring some or all of it. Pending: more
// is needed. Scheduled: fully pledged. Completed: received, or closed early.
export const foodNeeds = pgTable(
  "food_needs",
  {
    id: id(),
    charityId: integer("charity_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    foodItem: text("food_item").notNull(),
    quantity: quantity(),
    unit: text("unit").notNull(),
    pickupLocation: text("pickup_location").notNull(),
    area: text("area"),
    notes: text("notes"),
    urgent: boolean("urgent").notNull().default(false),
    status: needStatus("status").notNull().default("Pending"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("food_needs_charity_id_idx").on(t.charityId),
    index("food_needs_status_idx").on(t.status),
    check("food_needs_quantity_positive", sql`${t.quantity} > 0`),
  ],
);

// A donor's promise to bring part of a need (or all of it)
export const foodNeedPledges = pgTable(
  "food_need_pledges",
  {
    id: id(),
    foodNeedId: integer("food_need_id")
      .notNull()
      .references(() => foodNeeds.id, { onDelete: "cascade" }),
    donorId: integer("donor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    quantity: quantity(),
    // Set when the charity confirms the food arrived
    receivedAt: timestamp("received_at", { withTimezone: true }),
    pickupLocation: text("pickup_location").notNull(),
    pickupDate: date("pickup_date").notNull(),
    contactPhone: text("contact_phone").notNull(),
    notes: text("notes"),
    reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),
    overdueNotifiedAt: timestamp("overdue_notified_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("food_need_pledges_food_need_id_idx").on(t.foodNeedId),
    index("food_need_pledges_donor_id_idx").on(t.donorId),
    check("food_need_pledges_quantity_positive", sql`${t.quantity} > 0`),
  ],
);

// ---- Trust and safety ----

// Documents a charity sends to be verified. Files live in the private
// "verification-docs" bucket; only their keys are stored here.
export const charityVerifications = pgTable(
  "charity_verifications",
  {
    id: id(),
    charityId: integer("charity_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    address: text("address").notNull(),
    contact: text("contact").notNull(),
    description: text("description").notNull(),
    taxDocKey: text("tax_doc_key").notNull(),
    incorporationDocKey: text("incorporation_doc_key").notNull(),
    status: verificationStatus("status").notNull().default("pending"),
    rejectionReason: text("rejection_reason"),
    reviewedBy: integer("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("charity_verifications_charity_id_idx").on(t.charityId),
    index("charity_verifications_status_idx").on(t.status),
    // A charity has at most one request waiting for review
    uniqueIndex("charity_verifications_one_pending")
      .on(t.charityId)
      .where(sql`${t.status} = 'pending'`),
  ],
);

// Complaints and appeals, answered by an admin
export const cases = pgTable(
  "cases",
  {
    id: id(),
    kind: caseKind("kind").notNull(),
    reporterId: integer("reporter_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    offerId: integer("offer_id").references(() => donorOffers.id, { onDelete: "set null" }),
    description: text("description").notNull(),
    status: caseStatus("status").notNull().default("Open"),
    outcome: text("outcome"),
    handledBy: integer("handled_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("cases_reporter_id_idx").on(t.reporterId),
    index("cases_offer_id_idx").on(t.offerId),
    index("cases_status_idx").on(t.status),
    check("cases_description_not_blank", sql`length(trim(${t.description})) > 0`),
  ],
);

export const feedback = pgTable(
  "feedback",
  {
    id: id(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    category: text("category"),
    rating: smallint("rating"),
    comment: text("comment").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("feedback_user_id_idx").on(t.userId),
    index("feedback_created_at_idx").on(t.createdAt),
    check("feedback_rating_range", sql`${t.rating} IS NULL OR ${t.rating} BETWEEN 1 AND 5`),
  ],
);

export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    message: text("message").notNull(),
    link: text("link"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("notifications_user_id_id_idx").on(t.userId, t.id)],
);

// Who did what in the admin panel. Kept when the admin is deleted.
export const auditLog = pgTable(
  "audit_log",
  {
    id: id(),
    actorId: integer("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    targetUserId: integer("target_user_id"),
    details: jsonb("details"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_log_created_at_idx").on(t.createdAt)],
);
