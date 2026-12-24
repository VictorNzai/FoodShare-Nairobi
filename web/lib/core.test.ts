import bcrypt from "bcryptjs";
import { describe, expect, it } from "vitest";
import { safeEqual, sha256, sixDigitCode } from "./crypto";
import { burnTime } from "./password";
import { otherTotals, totalKg } from "./format";
import { addDays, daysBetween, formatNairobi, parseNairobiLocal, todayNairobi, weekdayOf } from "./time";
import { acceptOfferSchema, confirmPickupSchema, donorSignupSchema, loginSchema, offerSchema, pledgeSchema, reportQuerySchema } from "./validation";

describe("Nairobi time", () => {
  it("reads form times as East Africa Time and writes them back the same", () => {
    const date = parseNairobiLocal("2026-10-05T14:00");
    expect(date?.toISOString()).toBe("2026-10-05T11:00:00.000Z");
    expect(formatNairobi(date)).toBe("2026-10-05 14:00");
  });
  it("rejects malformed times", () => {
    expect(parseNairobiLocal("2026-10-05 14:00")).toBeNull();
    expect(parseNairobiLocal("2026-13-45T99:00")).toBeNull();
  });
  it("rolls the date over at Nairobi midnight, not UTC midnight", () => {
    expect(todayNairobi(new Date("2026-10-05T21:30:00Z"))).toBe("2026-10-06");
  });
});

describe("calendar days", () => {
  it("counts across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(daysBetween("2026-12-24", "2027-01-02")).toBe(9);
    expect(daysBetween("2026-12-24", "2026-12-24")).toBe(0);
  });
  it("knows the weekday, Sunday first", () => {
    expect(weekdayOf("2026-12-27")).toBe(0);
    expect(weekdayOf("2026-12-24")).toBe(4);
  });
});

describe("food totals", () => {
  it("adds weight only, and lists the rest by unit", () => {
    const items = [{ quantity: 2, unit: "kg" }, { quantity: 500, unit: "g" }, { quantity: 3, unit: "l" }, { quantity: 4, unit: "liters" }, { quantity: 10, unit: "pieces" }];
    expect(totalKg(items)).toBe(2.5);
    expect(otherTotals(items)).toBe("7 liters, 10 pieces");
  });
});

describe("crypto", () => {
  it("makes six-digit pickup codes, zero padded", () => {
    for (let i = 0; i < 200; i++) expect(sixDigitCode()).toMatch(/^\d{6}$/);
  });
  it("compares codes without throwing on different lengths", () => {
    expect(safeEqual("123456", "123456")).toBe(true);
    expect(safeEqual("123456", "123457")).toBe(false);
    expect(safeEqual("12", "123456")).toBe(false);
    expect(sha256("a")).toHaveLength(64);
  });
});

describe("password", () => {
  it("the dummy hash used for unknown emails is a real cost-12 bcrypt hash", async () => {
    expect(await burnTime("anything")).toBe(false);
    const start = performance.now();
    await burnTime("x");
    // A malformed hash would return at once and leak which emails exist
    expect(performance.now() - start).toBeGreaterThan(20);
    expect(bcrypt.getRounds("$2b$12$C6UzMDM.H6dfI/f/IKcEeO5L2YEPz0Ar9CLtPN02cVxH6Lg8w1Jle")).toBe(12);
  });
});

describe("validation", () => {
  it("normalises email and refuses mismatched passwords", () => {
    const ok = donorSignupSchema.safeParse({ fullname: "Amina", email: " Amina@Example.ORG ", phone: "0712 345678", password: "longenough", confirmPassword: "longenough" });
    expect(ok.success && ok.data.email).toBe("amina@example.org");
    expect(donorSignupSchema.safeParse({ fullname: "A", email: "a@b.co", phone: "0712345678", password: "longenough", confirmPassword: "different" }).success).toBe(false);
  });
  it("only accepts known roles at login", () => {
    expect(loginSchema.safeParse({ role: "superuser", email: "a@b.co", password: "x" }).success).toBe(false);
  });
  it("refuses offers with zero quantity, unknown categories or past expiry", () => {
    const base = { charityId: "1", foodType: "Fruits", description: "Mangoes", quantity: "5", unit: "kg", expiry: "2999-01-01", pickupAddress: "Westlands", area: "Westlands" };
    expect(offerSchema.safeParse(base).success).toBe(true);
    // No charity: offered to all of them
    expect(offerSchema.safeParse({ ...base, charityId: undefined }).data?.charityId).toBeNull();
    expect(offerSchema.safeParse({ ...base, area: "Mars" }).success).toBe(false);
    expect(offerSchema.safeParse({ ...base, quantity: "0" }).success).toBe(false);
    expect(offerSchema.safeParse({ ...base, foodType: "Rocks" }).success).toBe(false);
    expect(offerSchema.safeParse({ ...base, expiry: "2001-01-01" }).success).toBe(false);
  });
  it("keeps pledges to two decimals and above zero", () => {
    const base = { needId: "1", pickupLocation: "x", pickupDate: "2999-01-01", contactPhone: "0712 345678" };
    expect(pledgeSchema.safeParse({ ...base, quantity: "1.239" }).data?.quantity).toBe(1.24);
    expect(pledgeSchema.safeParse({ ...base, quantity: "0.001" }).success).toBe(false);
  });
  it("checks pickup inputs", () => {
    expect(acceptOfferSchema.safeParse({ offerId: "3", pickupAt: "2026-10-05T14:00" }).success).toBe(true);
    expect(confirmPickupSchema.safeParse({ offerId: "3", code: "123456", peopleFed: "-4" }).success).toBe(false);
    const fed = confirmPickupSchema.safeParse({ offerId: "3", code: "123456", peopleFed: "" });
    expect(fed.success && fed.data.peopleFed).toBeNull();
  });
  it("reports need a known type and an ordered range", () => {
    expect(reportQuerySchema.safeParse({ type: "top", start: "2026-01-01", end: "2026-02-01" }).success).toBe(true);
    expect(reportQuerySchema.safeParse({ type: "top", start: "2026-02-01", end: "2026-01-01" }).success).toBe(false);
    expect(reportQuerySchema.safeParse({ type: "passwords", start: "2026-01-01", end: "2026-02-01" }).success).toBe(false);
  });
});
