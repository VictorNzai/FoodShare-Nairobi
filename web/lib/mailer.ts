import "server-only";
import nodemailer from "nodemailer";

// Gmail with an app password, as before. Without credentials (local
// development, tests) emails are printed to the console instead of sent.
const user = process.env.EMAIL_USER;
const pass = process.env.EMAIL_PASSWORD;
const transport = user && pass ? nodemailer.createTransport({ service: "gmail", auth: { user, pass } }) : null;

/** False only on a live site without credentials; local development prints emails instead */
export const canSendEmail = () => transport !== null || process.env.NODE_ENV !== "production";

/** The site's address, for links in emails */
export function appUrl() {
  // Never build links from the Host header: it can be forged to send reset
  // links to someone else's domain.
  const url = process.env.APP_URL ?? (process.env.NODE_ENV === "production" ? null : "http://localhost:3000");
  if (!url) throw new Error("APP_URL is not set");
  return url.replace(/\/$/, "");
}

/** `bcc` is for announcements: recipients must not see each other's addresses */
export async function sendEmail({ to, bcc, subject, html }: { to?: string; bcc?: string[]; subject: string; html: string }) {
  if (!transport) {
    if (process.env.NODE_ENV === "production") throw new Error("Email is not configured (EMAIL_USER, EMAIL_PASSWORD)");
    console.info(`[email to ${to ?? bcc?.join(", ")}] ${subject}\n${html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}`);
    return;
  }
  await transport.sendMail({ from: `FoodShare Nairobi <${user}>`, to: to ?? user, bcc, subject, html });
}

/** Send, but never fail the action that caused the email. */
export async function trySendEmail(email: Parameters<typeof sendEmail>[0]) {
  try {
    await sendEmail(email);
  } catch (err) {
    console.error("Email failed:", email.subject, err);
  }
}

export function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}

/**
 * Wrap an email's content in the FoodShare look (olive frame, cream panel),
 * matching the website. Inline styles only: email clients ignore stylesheets.
 * `body` is HTML: escape user data with escapeHtml().
 */
export function emailLayout({ heading, body, button }: { heading: string; body: string; button?: { label: string; url: string } }) {
  const buttonHtml = button
    ? `<p style="margin:24px 0 0;"><a href="${escapeHtml(button.url)}" style="display:inline-block;background:#232a1a;color:#f0eddc;text-decoration:none;font-weight:bold;font-size:13px;letter-spacing:1px;text-transform:uppercase;padding:14px 24px;border-radius:999px;">${escapeHtml(button.label)}</a></p>`
    : "";
  return `<div style="margin:0;padding:24px 12px;background:#232a1a;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;">
    <tr><td style="padding:4px 8px 16px;color:#f0eddc;font-size:18px;font-weight:bold;">FoodShare Nairobi</td></tr>
    <tr><td style="background:#f0eddc;border-radius:24px;padding:32px 28px;color:#1d2415;font-size:15px;line-height:1.6;">
      <h1 style="margin:0 0 16px;font-size:22px;line-height:1.2;text-transform:uppercase;color:#1d2415;">${escapeHtml(heading)}</h1>
      ${body}
      ${buttonHtml}
    </td></tr>
    <tr><td style="padding:16px 8px 0;color:#d3d0bd;font-size:12px;">Fighting hunger, one meal at a time.</td></tr>
  </table>
</div>`;
}

/** A two-column list of details for an email body; values are escaped here. */
export function emailDetails(rows: Array<[string, unknown]>) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:16px 0;font-size:14px;">${rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:4px 16px 4px 0;color:#4b5540;vertical-align:top;">${escapeHtml(label)}</td><td style="padding:4px 0;font-weight:bold;">${escapeHtml(value)}</td></tr>`,
    )
    .join("")}</table>`;
}

const p = (text: string) => `<p style="margin:0 0 12px;">${text}</p>`;

export const emails = {
  /** A plain update: one message and a button to the page it is about */
  update: (subject: string, message: string, link: string | null) => ({
    subject: `${subject} - FoodShare Nairobi`,
    html: emailLayout({
      heading: subject,
      body: p(escapeHtml(message)),
      button: { label: "Open FoodShare", url: `${appUrl()}${link ?? "/login"}` },
    }),
  }),
  passwordReset: (link: string) => ({
    subject: "Password Reset - FoodShare",
    html: emailLayout({
      heading: "Reset your password",
      body:
        p("You requested a password reset. The link below expires in 1 hour.") +
        `<p style="margin:0;color:#4b5540;font-size:13px;">If the button doesn't work, copy and paste this address into your browser:<br><span style="word-break:break-all;">${escapeHtml(link)}</span></p>`,
      button: { label: "Reset password", url: link },
    }),
  }),
  verificationCode: (code: string) => ({
    subject: "Your FoodShare Email Verification OTP",
    html: emailLayout({
      heading: "Verify your email",
      body:
        p("Your OTP for FoodShare email verification is:") +
        `<p style="margin:0 0 12px;font-size:30px;font-weight:bold;letter-spacing:8px;">${escapeHtml(code)}</p>` +
        `<p style="margin:0;">This code is valid for 10 minutes.</p>`,
    }),
  }),
  charityApproved: (name: string) => ({
    subject: "Your Charity Has Been Approved - FoodShare Nairobi",
    html: emailLayout({
      heading: "Your charity has been approved",
      body:
        p(`Dear <b>${escapeHtml(name)}</b>,`) +
        p("Congratulations! Your information has been reviewed and <b>approved</b> by our admin team.") +
        p("You now have access to more features, including posting food needs, claiming open donations and connecting with donors.") +
        p("Thank you for joining FoodShare Nairobi and making a difference in our community!") +
        `<p style="margin:0;">Best regards,<br>FoodShare Nairobi Team</p>`,
    }),
  }),
  foodNeedPosted: (name: string, need: { foodItem: string; quantity: string; pickupLocation: string; date: string; notes?: string | null }) => ({
    subject: "Your Food Need Has Been Submitted - FoodShare Nairobi",
    html: emailLayout({
      heading: "Your food need has been submitted",
      body:
        p(`Dear <b>${escapeHtml(name)}</b>,`) +
        `<p style="margin:0;">Your food need has been submitted successfully. We will tell you when a donor pledges to bring some of it.</p>` +
        emailDetails([
          ["Food Item", need.foodItem],
          ["Quantity", need.quantity],
          ["Deliver To", need.pickupLocation],
          ["Date Submitted", need.date],
          ...(need.notes ? ([["Notes", need.notes]] as Array<[string, string]>) : []),
        ]) +
        `<p style="margin:0;">Thank you for using FoodShare Nairobi!</p>`,
    }),
  }),
  pledgeReceived: (name: string, pledge: { quantity: string; pickupLocation: string; pickupDate: string; contactPhone: string; notes?: string | null }) => ({
    subject: "A Donor Has Pledged to Fulfill Your Food Request!",
    html: emailLayout({
      heading: "A donor has pledged to fulfill your request",
      body:
        p(`Dear ${escapeHtml(name)},`) +
        `<p style="margin:0;">Good news! A donor has pledged to fulfill your food request. Here are the details:</p>` +
        emailDetails([
          ["Quantity", pledge.quantity],
          ["Coming From", pledge.pickupLocation],
          ["Delivery Date", pledge.pickupDate],
          ["Contact Phone", pledge.contactPhone],
          ["Additional Notes", pledge.notes || "None"],
        ]) +
        p("Please log in to your FoodShare profile to view the progress of your request.") +
        p("Thank you for using FoodShare Nairobi!") +
        `<p style="margin:0;color:#4b5540;font-size:13px;">This is an automated message from FoodShare Nairobi.</p>`,
    }),
  }),
};
