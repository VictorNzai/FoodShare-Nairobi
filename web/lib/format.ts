export function initials(name: string): string {
  return String(name)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}

/** 12.5 -> "12.5", 12 -> "12" */
export function formatQuantity(quantity: number | string, unit?: string | null): string {
  const n = Number(quantity);
  const text = Number.isFinite(n) ? n.toLocaleString("en-GB", { maximumFractionDigits: 2 }) : String(quantity);
  return unit ? `${text} ${unit}` : text;
}
