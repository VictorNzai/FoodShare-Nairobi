// Create the first admin (or another one) from the command line.
//   npm run create-admin -- "Full Name" admin@example.org
// Prints a new password and access key once. Neither is stored in plain text.
import { randomBytes } from "node:crypto";

try {
  process.loadEnvFile(".env.local");
} catch {}

const [name, rawEmail] = process.argv.slice(2);
const email = rawEmail?.trim().toLowerCase();
if (!name?.trim() || !email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error('Usage: npm run create-admin -- "Full Name" admin@example.org');
  process.exit(1);
}

const { db, pool } = await import("../db");
const { users } = await import("../db/schema");
const { hashSecret } = await import("../lib/password");

const password = randomBytes(12).toString("base64url");
const accessKey = randomBytes(18).toString("base64url");
try {
  await db.insert(users).values({
    role: "admin",
    name: name.trim(),
    email,
    passwordHash: await hashSecret(password),
    accessKeyHash: await hashSecret(accessKey),
    emailVerifiedAt: new Date(),
  });
  console.log(`Admin created on branch ${process.env.NEON_BRANCH ?? "(unknown)"}.`);
  console.log(`  Email:      ${email}`);
  console.log(`  Password:   ${password}`);
  console.log(`  Access key: ${accessKey}`);
  console.log("Save these now: they are not shown again. Change the password with Forgot Password if you like.");
} catch (err) {
  const code = (err as { cause?: { code?: string } }).cause?.code;
  console.error(code === "23505" ? "An admin with that email already exists." : err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
