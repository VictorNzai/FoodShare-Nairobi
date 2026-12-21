"use server";

import { and, eq, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { destroySession, getCurrentUser } from "@/lib/session";

export async function logout() {
  await destroySession();
  redirect("/login");
}

/** Mark the signed-in user's notifications as read. */
export async function markInboxRead() {
  const user = await getCurrentUser();
  if (!user) return;
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
  refresh();
}
