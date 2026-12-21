/** One CSV field: quoted when needed, and never read as a formula by a spreadsheet */
function field(value: unknown): string {
  if (value == null) return "";
  let text = value instanceof Date ? value.toISOString() : String(value);
  // A cell starting with = + - @ (or a tab/return) runs as a formula in Excel and Sheets
  if (/^[=+\-@\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(fields: string[], rows: Record<string, unknown>[]): string {
  return [fields.join(","), ...rows.map((row) => fields.map((f) => field(row[f])).join(","))].join("\r\n");
}
