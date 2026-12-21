import "server-only";
import { and, eq, gt, lt } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { charityProfiles, sessions, users } from "@/db/schema";
import { randomToken, sha256 } from "./crypto";

// ponytail: fixed 30-day sessions, no sliding renewal; add renewal in proxy.ts
// if people complain about being signed out monthly.
const SESSION_DAYS = 30;
// __Host- cookies must be Secure, so the prefix is only used over HTTPS
const COOKIE = process.env.NODE_ENV === "production" ? "__Host-fs_session" : "fs_session";

export type Role = "donor" | "charity" | "admin";

export const HOME: Record<Role, string> = {
  donor: "/donor",
  charity: "/charity",
  admin: "/admin",
};

/** Start a session for a user and set the cookie. Call from a Server Action. */
export async function createSession(userId: number) {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.insert(sessions).values({ tokenHash: sha256(token), userId, expiresAt });
  // Expired sessions are cleared now and then, at sign-in
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/** End this device's session. */
export async function destroySession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
  store.delete(COOKIE);
}

/** Sign a user out everywhere (after a ban, password reset or role change). */
export async function destroyAllSessions(userId: number) {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

/**
 * The signed-in user, or null. Banned users and expired sessions count as
 * signed out. Cached for the length of one request.
 */
export const getCurrentUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db
    .select({
      id: users.id,
      role: users.role,
      name: users.name,
      email: users.email,
      phone: users.phone,
      status: users.status,
      emailVerifiedAt: users.emailVerifiedAt,
      charityVerifiedAt: charityProfiles.verifiedAt,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .leftJoin(charityProfiles, eq(charityProfiles.userId, users.id))
    .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  if (!row || row.status !== "active") return null;
  return row;
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/**
 * The signed-in user with this role. Anyone else is sent away: signed-out
 * visitors to the login page, other roles to their own dashboard.
 * Every page and Server Action for a role starts with this.
 */
export async function requireRole(role: Role): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== role) redirect(HOME[user.role]);
  return user;
}

export const SESSION_COOKIE = COOKIE;
