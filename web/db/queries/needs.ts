import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { foodNeeds, users } from "@/db/schema";

const columns = {
  id: foodNeeds.id,
  charityId: foodNeeds.charityId,
  orgName: users.name,
  foodItem: foodNeeds.foodItem,
  quantity: foodNeeds.quantity,
  unit: foodNeeds.unit,
  pickupLocation: foodNeeds.pickupLocation,
  notes: foodNeeds.notes,
  urgent: foodNeeds.urgent,
  status: foodNeeds.status,
  createdAt: foodNeeds.createdAt,
};

/** Needs still waiting for a donor, urgent first, then newest. Banned charities' needs are hidden. */
export function openNeeds() {
  return db
    .select(columns)
    .from(foodNeeds)
    .innerJoin(users, eq(users.id, foodNeeds.charityId))
    .where(and(eq(foodNeeds.status, "Pending"), eq(users.status, "active")))
    .orderBy(desc(foodNeeds.urgent), desc(foodNeeds.createdAt), desc(foodNeeds.id));
}

export async function needById(id: number) {
  const [need] = await db.select(columns).from(foodNeeds).innerJoin(users, eq(users.id, foodNeeds.charityId)).where(eq(foodNeeds.id, id));
  return need ?? null;
}

export type Need = Awaited<ReturnType<typeof openNeeds>>[number];
