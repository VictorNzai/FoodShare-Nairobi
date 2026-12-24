import { z } from "zod";
import { todayNairobi } from "./time";

// Choices offered by the forms. The server accepts nothing else.
export const FOOD_CATEGORIES = [
  "Cereals",
  "Vegetables",
  "Fruits",
  "Dairy",
  "Baked Goods",
  "Canned Foods",
  "Meat & Poultry",
  "Other",
] as const;
export const UNITS = ["kg", "g", "liters", "pieces", "packs", "other"] as const;
export const NEED_UNITS = ["kg", "l", "pieces", "packs"] as const;
export const INSTITUTION_TYPES = ["Children's Home", "Community Kitchen", "Rehabilitation Center"] as const;
export const FEEDBACK_CATEGORIES = [
  "General",
  "Bug",
  "Suggestion",
  "Feature Request",
  "User Experience",
  "Compliment",
  "Complaint",
  "Other",
] as const;
export const CASE_STATUSES = ["Open", "In Review", "Resolved", "Dismissed"] as const;
export const OFFER_STATUSES = ["Pending", "Scheduled", "Completed", "Denied", "Cancelled", "Expired"] as const;
// Parts of Nairobi, for matching food with someone nearby
export const AREAS = [
  "CBD", "Dagoretti", "Eastleigh", "Embakasi", "Githurai", "Kahawa", "Karen", "Kasarani", "Kawangware", "Kayole",
  "Kibera", "Kileleshwa", "Kilimani", "Langata", "Lavington", "Mathare", "Mukuru", "Parklands", "Rongai", "Roysambu",
  "Ruaka", "Ruaraka", "South B", "South C", "Umoja", "Upper Hill", "Westlands", "Other",
] as const;
// Index is the day number: 0 is Sunday
export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const text = (label: string, max = 200) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(1, `${label} is required.`)
    .max(max, `${label} must be ${max} characters or fewer.`);

const optionalText = (max = 1000) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .optional()
    .transform((v) => v || null);

export const email = z
  .string({ error: "Email is required." })
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address.").max(254));

// bcrypt only reads the first 72 bytes
export const newPassword = z
  .string({ error: "Password is required." })
  .min(8, "Password must be at least 8 characters.")
  .max(72, "Password must be 72 characters or fewer.");

const phone = z
  .string({ error: "Phone number is required." })
  .trim()
  .regex(/^\+?[0-9 ()-]{7,20}$/, "Enter a valid phone number.");

const positiveQuantity = z.coerce
  .number({ error: "Quantity must be a number." })
  .min(0.01, "Quantity must be more than 0.")
  .max(99_999_999, "Quantity is too large.")
  // Stored with two decimals, so round here and not in the database
  .transform((n) => Math.round(n * 100) / 100);

const area = z.enum(AREAS, { error: "Choose an area." });

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.");
const notPast = (label: string) =>
  isoDate.refine((d) => d >= todayNairobi(), `${label} cannot be in the past.`);

const matching = <T extends { password: string; confirmPassword: string }>(s: z.ZodType<T>) =>
  s.refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  role: z.enum(["donor", "charity", "admin"], { error: "Choose an account type." }),
  email,
  password: z.string().min(1, "Password is required.").max(200),
  accessKey: z.string().max(200).optional(),
});

export const donorSignupSchema = matching(
  z.object({
    fullname: text("Full name", 100),
    email,
    phone,
    password: newPassword,
    confirmPassword: z.string(),
  }),
);

export const charitySignupSchema = matching(
  z.object({
    orgname: text("Organization name", 150),
    email,
    phone,
    reg: text("Registration number", 50),
    institutionType: z.enum(INSTITUTION_TYPES, { error: "Please select an institution type." }),
    password: newPassword,
    confirmPassword: z.string(),
  }),
);

export const forgotPasswordSchema = z.object({
  email,
  role: z.enum(["donor", "charity"], { error: "Choose an account type." }),
});

export const resetPasswordSchema = matching(
  z.object({
    token: z.string().min(20).max(200),
    password: newPassword,
    confirmPassword: z.string(),
  }),
);

export const changePasswordSchema = matching(
  z.object({
    currentPassword: z.string().min(1, "Enter your current password.").max(200),
    password: newPassword,
    confirmPassword: z.string(),
  }),
);

/** Food offered to one charity, or to every verified charity when no charity is given */
export const offerSchema = z.object({
  charityId: z
    .string()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .pipe(z.number().int().positive().nullable()),
  foodType: z.enum(FOOD_CATEGORIES, { error: "Select a category." }),
  description: text("Food description"),
  quantity: positiveQuantity,
  unit: z.enum(UNITS, { error: "Choose a unit." }),
  expiry: notPast("Expiry date"),
  pickupAddress: text("Pickup address"),
  area,
  notes: optionalText(),
});

/** The ticked days of "repeat this donation"; none means once */
export const weekdaysSchema = z.array(z.coerce.number().int().min(0).max(6)).max(7);

export const foodNeedSchema = z.object({
  foodItem: text("Food item"),
  quantity: positiveQuantity,
  unit: z.enum(NEED_UNITS),
  pickupLocation: text("Delivery address"),
  area,
  urgent: z
    .string()
    .optional()
    .transform((v) => v === "on"),
  notes: optionalText(),
});

export const pledgeSchema = z.object({
  needId: z.coerce.number().int().positive(),
  quantity: positiveQuantity,
  pickupLocation: text("Where you are coming from"),
  pickupDate: notPast("Delivery date"),
  contactPhone: phone,
  notes: optionalText(),
});

export const acceptOfferSchema = z.object({
  offerId: z.coerce.number().int().positive(),
  pickupAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Choose a pickup date and time."),
});

const peopleFed = z
  .string()
  .optional()
  .transform((v) => (v ? Number.parseInt(v, 10) : null))
  .pipe(z.number().int().min(0, "People fed cannot be negative.").max(1_000_000).nullable());

export const confirmPickupSchema = z.object({
  offerId: z.coerce.number().int().positive(),
  // Checked before the try is counted: a blank or half-typed code is not a guess
  code: z.string({ error: "Enter the 6-digit pickup code." }).trim().regex(/^\d{6}$/, "Enter the 6-digit pickup code."),
  peopleFed,
});

/** An admin settles a pickup the two sides could not finish themselves */
export const resolvePickupSchema = z.object({
  offerId: z.coerce.number().int().positive(),
  outcome: z.enum(["Completed", "Cancelled"]),
  peopleFed,
});

export const rejectionReasonSchema = text("Reason", 1000);

export const feedbackSchema = z.object({
  category: z.enum(FEEDBACK_CATEGORIES).default("General"),
  rating: z
    .string()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .pipe(z.number().int().min(1, "Rating must be 1 to 5.").max(5, "Rating must be 1 to 5.").nullable()),
  comment: text("Feedback", 2000),
});

export const caseSchema = z.object({
  kind: z.enum(["complaint", "appeal"]),
  offerId: z
    .string()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .pipe(z.number().int().positive().nullable()),
  description: text("Description", 2000),
});

/** A banned user cannot log in, so they appeal from the login page */
export const banAppealSchema = z.object({
  role: z.enum(["donor", "charity"]),
  email,
  password: z.string().min(1).max(200),
  description: text("Appeal", 2000),
});

export const caseUpdateSchema = z.object({
  caseId: z.coerce.number().int().positive(),
  status: z.enum(CASE_STATUSES),
  outcome: optionalText(2000),
});

export const donorProfileSchema = z.object({
  name: text("Full name", 100),
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || null)
    .pipe(z.string().regex(/^\+?[0-9 ()-]{7,20}$/, "Enter a valid phone number.").nullable()),
});

export const charityProfileSchema = z.object({
  name: text("Organization name", 150),
  phone,
  address: text("Address"),
  area,
  contact: text("Contact"),
  description: text("Description", 2000),
});

export const verificationSchema = z.object({
  address: text("Organization address"),
  contact: text("Contact"),
  description: text("Organization description", 2000),
});

export const reportQuerySchema = z
  .object({
    type: z.enum(["donations", "category", "users", "food", "feedback", "approvals", "top"]),
    start: isoDate,
    end: isoDate,
  })
  .refine((q) => q.start <= q.end, "Start date must be on or before end date.");

/** The first error message, for showing in a toast. */
export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Please check the form.";
}
