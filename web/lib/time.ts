// Kenya is UTC+3 all year (no daylight saving), so a time typed into a form is
// read as Nairobi time by appending the offset.
const NAIROBI_OFFSET = "+03:00";
const LOCAL_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** "2026-10-05T14:00" (from <input type="datetime-local">) -> Date, or null if malformed */
export function parseNairobiLocal(value: string): Date | null {
  if (!LOCAL_DATETIME.test(value)) return null;
  const date = new Date(`${value}:00${NAIROBI_OFFSET}`);
  return Number.isNaN(date.getTime()) ? null : date;
}

const nairobi = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Africa/Nairobi",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** Date -> "2026-10-05 14:00" in Nairobi time */
export function formatNairobi(date: Date | string | null | undefined): string {
  if (!date) return "";
  return nairobi.format(new Date(date)).replace(",", "");
}

/** Today's date in Nairobi as "YYYY-MM-DD" */
export function todayNairobi(now = new Date()): string {
  return formatNairobi(now).slice(0, 10);
}

/** Move a "YYYY-MM-DD" by whole days */
export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Whole days from one "YYYY-MM-DD" to another */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** 0 (Sunday) to 6 for a "YYYY-MM-DD" */
export function weekdayOf(day: string): number {
  return new Date(`${day}T00:00:00Z`).getUTCDay();
}

/** Date or "YYYY-MM-DD" -> "5 Oct 2026" */
export function formatDay(value: Date | string | null | undefined): string {
  if (!value) return "-";
  const date = typeof value === "string" && value.length === 10 ? new Date(`${value}T00:00:00${NAIROBI_OFFSET}`) : new Date(value);
  return date.toLocaleDateString("en-GB", { timeZone: "Africa/Nairobi", day: "numeric", month: "short", year: "numeric" });
}

/** Date -> "5 Oct 2026, 14:00" */
export function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return "-";
  return new Date(value).toLocaleString("en-GB", {
    timeZone: "Africa/Nairobi",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
