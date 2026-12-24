"use server";

import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { authTokens, cases, charityProfiles, users } from "@/db/schema";
import { BANNED, fail, ok, type ActionResult } from "@/lib/action";
import { randomToken, safeEqual, sha256, sixDigitCode } from "@/lib/crypto";
import { appUrl, emails, sendEmail } from "@/lib/mailer";
import { LINKS, notifyAdmins } from "@/lib/notify";
import { burnTime, hashSecret, verifySecret } from "@/lib/password";
import { clientIp, withinLimit } from "@/lib/rate-limit";
import { HOME, createSession, destroyAllSessions, requireRole } from "@/lib/session";
import {
  banAppealSchema,
  charitySignupSchema,
  donorSignupSchema,
  firstError,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
} from "@/lib/validation";

const TOO_MANY = "Too many attempts. Please wait a few minutes and try again.";
const MINUTE = 60;

function isUniqueViolation(err: unknown) {
  const code = (err as { code?: string; cause?: { code?: string } })?.cause?.code ?? (err as { code?: string })?.code;
  return code === "23505";
}

// ---- Login ----

export async function login(data: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { role, email, password, accessKey } = parsed.data;

  const ip = await clientIp();
  if (!(await withinLimit(`login:ip:${ip}`, 30, 15 * MINUTE)) || !(await withinLimit(`login:${role}:${email}`, 8, 15 * MINUTE))) {
    return fail(TOO_MANY);
  }

  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.role, role), eq(users.email, email)))
    .limit(1);

  const invalid = role === "admin" ? "Invalid credentials or access key" : "Invalid email or password";
  if (!user) {
    await burnTime(password);
    return fail(invalid);
  }
  const passwordOk = await verifySecret(password, user.passwordHash);
  const keyOk = role !== "admin" || (user.accessKeyHash !== null && (await verifySecret(accessKey ?? "", user.accessKeyHash)));
  if (!passwordOk || !keyOk) return fail(invalid);

  if (user.status === "banned") {
    return fail(`Your ${role} account ${BANNED}. If you believe this is a mistake, please appeal.`);
  }

  await createSession(user.id);
  redirect(HOME[role]);
}

/** A banned donor or charity cannot log in, so they prove who they are with their password and appeal here. */
export async function appealBan(data: FormData): Promise<ActionResult> {
  const parsed = banAppealSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { role, email, password, description } = parsed.data;
  // Counts as a login try: otherwise this would be a second place to guess passwords
  if (!(await withinLimit(`login:ip:${await clientIp()}`, 30, 15 * MINUTE)) || !(await withinLimit(`login:${role}:${email}`, 8, 15 * MINUTE))) return fail(TOO_MANY);
  const [user] = await db.select().from(users).where(and(eq(users.role, role), eq(users.email, email)));
  if (!user) {
    await burnTime(password);
    return fail("Invalid email or password");
  }
  if (!(await verifySecret(password, user.passwordHash))) return fail("Invalid email or password");
  if (user.status !== "banned") return fail("This account is not banned. Please log in.");
  if (!(await withinLimit(`appeal:${user.id}`, 3, 24 * 60 * MINUTE))) return fail(TOO_MANY);
  await db.insert(cases).values({ kind: "appeal", reporterId: user.id, description: `Ban appeal: ${description}` });
  await notifyAdmins(`${user.name} appealed their ban.`, LINKS.adminCases);
  return ok("Appeal sent. We will email you the decision.");
}

// ---- Signup ----

async function signupAllowed() {
  return withinLimit(`signup:ip:${await clientIp()}`, 10, 60 * MINUTE);
}

export async function signupDonor(data: FormData): Promise<ActionResult> {
  const parsed = donorSignupSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  if (!(await signupAllowed())) return fail(TOO_MANY);
  const { fullname, email, phone, password } = parsed.data;
  try {
    await db.insert(users).values({ role: "donor", email, name: fullname, phone, passwordHash: await hashSecret(password) });
  } catch (err) {
    if (isUniqueViolation(err)) return fail("A donor account with this email already exists.");
    throw err;
  }
  return ok("Donor account created successfully. Please log in.");
}

export async function signupCharity(data: FormData): Promise<ActionResult> {
  const parsed = charitySignupSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  if (!(await signupAllowed())) return fail(TOO_MANY);
  const { orgname, email, phone, reg, institutionType, password } = parsed.data;
  const passwordHash = await hashSecret(password);
  try {
    await db.transaction(async (tx) => {
      const [user] = await tx
        .insert(users)
        .values({ role: "charity", email, name: orgname, phone, passwordHash })
        .returning({ id: users.id });
      await tx.insert(charityProfiles).values({ userId: user.id, registrationNumber: reg, institutionType });
    });
  } catch (err) {
    if (isUniqueViolation(err)) return fail("A charity account with this email already exists.");
    throw err;
  }
  return ok("Charity account created successfully. Please log in.");
}

// ---- Password reset ----

// The same answer whether or not the account exists
const RESET_SENT = "If an account with that email exists, a password reset link has been sent to it.";

export async function requestPasswordReset(data: FormData): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { email, role } = parsed.data;
  if (!(await withinLimit(`reset:ip:${await clientIp()}`, 10, 60 * MINUTE)) || !(await withinLimit(`reset:${role}:${email}`, 3, 60 * MINUTE))) {
    return fail(TOO_MANY);
  }

  const [user] = await db
    .select({ id: users.id, status: users.status })
    .from(users)
    .where(and(eq(users.role, role), eq(users.email, email)))
    .limit(1);
  if (!user || user.status !== "active") return ok(RESET_SENT);

  const token = randomToken();
  await db.transaction(async (tx) => {
    // Only the newest link works
    await tx
      .update(authTokens)
      .set({ usedAt: new Date() })
      .where(and(eq(authTokens.userId, user.id), eq(authTokens.purpose, "password_reset"), isNull(authTokens.usedAt)));
    await tx.insert(authTokens).values({
      userId: user.id,
      purpose: "password_reset",
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + 60 * MINUTE * 1000),
    });
  });
  try {
    await sendEmail({ to: email, ...emails.passwordReset(`${appUrl()}/reset-password?token=${token}`) });
  } catch (err) {
    console.error("Password reset email failed:", err);
    return fail("Failed to send email. Please try again later.");
  }
  return ok(RESET_SENT);
}

export async function resetPassword(data: FormData): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail(firstError(parsed.error));
  if (!(await withinLimit(`reset-use:ip:${await clientIp()}`, 20, 15 * MINUTE))) return fail(TOO_MANY);
  const { token, password } = parsed.data;

  const passwordHash = await hashSecret(password);
  const userId = await db.transaction(async (tx) => {
    // Claiming the token and changing the password happen together, so a link works once
    const [claimed] = await tx
      .update(authTokens)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(authTokens.tokenHash, sha256(token)),
          eq(authTokens.purpose, "password_reset"),
          isNull(authTokens.usedAt),
          gt(authTokens.expiresAt, new Date()),
        ),
      )
      .returning({ userId: authTokens.userId });
    if (!claimed) return null;
    await tx.update(users).set({ passwordHash }).where(eq(users.id, claimed.userId));
    return claimed.userId;
  });
  if (!userId) return fail("Invalid or expired link. Please request a new one.");
  // Anyone signed in with the old password is signed out
  await destroyAllSessions(userId);
  return ok("Password reset successful. Please log in.");
}

// ---- Email verification (donors) ----

const CODE_MINUTES = 10;
const CODE_ATTEMPTS = 5;

export async function sendVerificationCode(): Promise<ActionResult> {
  const user = await requireRole("donor");
  if (user.emailVerifiedAt) return ok("Your email is already verified.");
  if (!(await withinLimit(`verify-send:${user.id}`, 5, 60 * MINUTE))) return fail(TOO_MANY);

  const code = sixDigitCode();
  const salt = randomToken();
  await db.transaction(async (tx) => {
    await tx
      .update(authTokens)
      .set({ usedAt: new Date() })
      .where(and(eq(authTokens.userId, user.id), eq(authTokens.purpose, "email_verification"), isNull(authTokens.usedAt)));
    await tx.insert(authTokens).values({
      userId: user.id,
      purpose: "email_verification",
      // Stored as "salt:hash", so equal codes give different hashes
      tokenHash: `${salt}:${sha256(`${salt}:${code}`)}`,
      expiresAt: new Date(Date.now() + CODE_MINUTES * MINUTE * 1000),
    });
  });
  try {
    await sendEmail({ to: user.email, ...emails.verificationCode(code) });
  } catch (err) {
    console.error("Verification email failed:", err);
    return fail("Failed to send OTP. Email service may not be configured. Please contact support.");
  }
  return ok("An OTP has been sent to your email address. Please check your inbox.");
}

export async function verifyEmailCode(data: FormData): Promise<ActionResult> {
  const user = await requireRole("donor");
  const code = String(data.get("otp") ?? "").trim();
  if (!/^\d{6}$/.test(code)) return fail("Invalid code. Please enter the 6-digit code sent to your email.");
  if (!(await withinLimit(`verify-check:${user.id}`, 10, 15 * MINUTE))) return fail(TOO_MANY);

  const [token] = await db
    .select()
    .from(authTokens)
    .where(and(eq(authTokens.userId, user.id), eq(authTokens.purpose, "email_verification"), isNull(authTokens.usedAt)))
    .orderBy(desc(authTokens.id))
    .limit(1);
  if (!token || token.expiresAt < new Date()) return fail("OTP expired. Please request a new one.");
  if (token.attempts >= CODE_ATTEMPTS) return fail("Too many wrong codes. Please request a new one.");

  const [salt, expected] = token.tokenHash.split(":");
  if (!safeEqual(sha256(`${salt}:${code}`), expected)) {
    await db.update(authTokens).set({ attempts: token.attempts + 1 }).where(eq(authTokens.id, token.id));
    return fail("Invalid OTP.");
  }
  await db.transaction(async (tx) => {
    await tx.update(authTokens).set({ usedAt: new Date() }).where(eq(authTokens.id, token.id));
    await tx.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, user.id));
  });
  return ok("Email verified successfully!");
}
