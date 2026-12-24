-- Open donations, pickup cancellation, partial pledges, areas, repeat donations.
-- drizzle-kit runs every pending migration in one transaction, and Postgres will
-- not use an enum value added in the same transaction, so offer_status is rebuilt.
ALTER TABLE "donor_offers" DROP CONSTRAINT "donor_offers_scheduled_has_pickup";--> statement-breakpoint
ALTER TABLE "donor_offers" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
ALTER TYPE "public"."offer_status" RENAME TO "offer_status_old";--> statement-breakpoint
CREATE TYPE "public"."offer_status" AS ENUM('Pending', 'Scheduled', 'Completed', 'Denied', 'Cancelled', 'Expired');--> statement-breakpoint
ALTER TABLE "donor_offers" ALTER COLUMN "status" TYPE "public"."offer_status" USING "status"::text::"public"."offer_status";--> statement-breakpoint
DROP TYPE "public"."offer_status_old";--> statement-breakpoint
ALTER TABLE "donor_offers" ALTER COLUMN "status" SET DEFAULT 'Pending';--> statement-breakpoint
ALTER TABLE "donor_offers" ADD CONSTRAINT "donor_offers_scheduled_has_pickup" CHECK ("donor_offers"."status" NOT IN ('Scheduled', 'Completed') OR "donor_offers"."pickup_at" IS NOT NULL OR "donor_offers"."completed_at" IS NOT NULL);--> statement-breakpoint
ALTER TABLE "donor_offers" ALTER COLUMN "charity_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "donor_offers" ADD COLUMN "open" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "donor_offers" ADD COLUMN "area" text;--> statement-breakpoint
ALTER TABLE "donor_offers" ADD COLUMN "reminder_sent_at" timestamp with time zone;--> statement-breakpoint
-- General donations become open offers. The old table had no pickup time or code,
-- so one that was only "Scheduled" goes back to waiting for a charity; food that
-- was handed over without a known charity cannot be a completed pickup.
INSERT INTO "donor_offers" ("donor_id", "charity_id", "open", "food_type", "description", "quantity", "unit", "expiry", "pickup_address", "notes", "status", "completed_at", "created_at", "updated_at")
SELECT "donor_id",
  CASE WHEN "status" IN ('Pending', 'Scheduled') THEN NULL ELSE "charity_id" END,
  true, "category", "description", "quantity", "unit", "expiry", "pickup_address", "notes",
  (CASE
    WHEN "status" IN ('Picked Up', 'Delivered') AND "charity_id" IS NOT NULL THEN 'Completed'
    WHEN "status" IN ('Picked Up', 'Delivered', 'Cancelled') THEN 'Cancelled'
    ELSE 'Pending'
  END)::"public"."offer_status",
  CASE WHEN "status" IN ('Picked Up', 'Delivered') AND "charity_id" IS NOT NULL THEN "updated_at" END,
  "created_at", "updated_at"
FROM "food_donations" ORDER BY "id";--> statement-breakpoint
DROP TABLE "food_donations";--> statement-breakpoint
DROP TYPE "public"."donation_status";--> statement-breakpoint
ALTER TABLE "donor_offers" ADD CONSTRAINT "donor_offers_direct_has_charity" CHECK ("donor_offers"."open" OR "donor_offers"."charity_id" IS NOT NULL);--> statement-breakpoint
ALTER TABLE "donor_offers" ADD CONSTRAINT "donor_offers_claimed_has_charity" CHECK ("donor_offers"."status" NOT IN ('Scheduled', 'Completed') OR "donor_offers"."charity_id" IS NOT NULL);--> statement-breakpoint
ALTER TABLE "charity_profiles" ADD COLUMN "area" text;--> statement-breakpoint
ALTER TABLE "food_needs" ADD COLUMN "area" text;--> statement-breakpoint
ALTER TABLE "charity_verifications" ADD COLUMN "rejection_reason" text;--> statement-breakpoint
-- Until now one pledge covered the whole need
ALTER TABLE "food_need_pledges" ADD COLUMN "quantity" numeric(10, 2);--> statement-breakpoint
ALTER TABLE "food_need_pledges" ADD COLUMN "received_at" timestamp with time zone;--> statement-breakpoint
UPDATE "food_need_pledges" p SET "quantity" = n."quantity", "received_at" = CASE WHEN n."status" = 'Completed' THEN n."updated_at" END FROM "food_needs" n WHERE n."id" = p."food_need_id";--> statement-breakpoint
ALTER TABLE "food_need_pledges" ALTER COLUMN "quantity" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "food_need_pledges" ADD CONSTRAINT "food_need_pledges_quantity_positive" CHECK ("food_need_pledges"."quantity" > 0);--> statement-breakpoint
DROP INDEX "food_need_pledges_food_need_id_key";--> statement-breakpoint
CREATE INDEX "food_need_pledges_food_need_id_idx" ON "food_need_pledges" USING btree ("food_need_id");
