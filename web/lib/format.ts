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
  // "74 other" and "5 l" read badly
  const name = unit === "other" ? "items" : unit === "l" ? "liters" : unit;
  return name ? `${text} ${name}` : text;
}

type Amount = { quantity: number; unit: string };

/** Kilograms in a list of food; liters and pieces are not weight, so they are left out */
export function totalKg(items: Amount[]): number {
  return items.reduce((sum, i) => sum + (i.unit === "kg" ? i.quantity : i.unit === "g" ? i.quantity / 1000 : 0), 0);
}

/** What totalKg leaves out: "30 liters, 120 pieces" */
export function otherTotals(items: Amount[]): string {
  const sums = new Map<string, number>();
  for (const { quantity, unit } of items) {
    if (unit === "kg" || unit === "g") continue;
    const name = unit === "l" ? "liters" : unit === "other" ? "other items" : unit;
    sums.set(name, (sums.get(name) ?? 0) + quantity);
  }
  return [...sums].map(([unit, sum]) => formatQuantity(sum, unit)).join(", ");
}

/** "Olympic Estate" in Kibera -> "Olympic Estate (Kibera)"; the area is not repeated if the address names it */
export function withArea(address: string, area: string | null): string {
  return area && !address.toLowerCase().includes(area.toLowerCase()) ? `${address} (${area})` : address;
}
