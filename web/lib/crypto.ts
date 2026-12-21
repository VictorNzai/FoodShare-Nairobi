import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

/** 256 bits of randomness, URL-safe */
export const randomToken = () => randomBytes(32).toString("base64url");

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/** "042917": six digits, leading zeros kept */
export const sixDigitCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

/** Constant-time comparison of two short strings */
export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
