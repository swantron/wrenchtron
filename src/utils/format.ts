import { parseOdometer } from "./vehicleImport";

export function formatCost(cents: number): string {
  if (!cents) return "—";
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Cents from a typed amount ("$1,234.50"). Blank is 0; anything unclear is null, never a guess. */
export function parseCost(text: string): number | null {
  const amount = text.replace(/[$,\s]/g, "");
  if (!amount) return 0;
  return /^(\d+\.?\d*|\.\d+)$/.test(amount) ? Math.round(Number(amount) * 100) : null;
}

/** Whole miles from a typed reading ("42,118.6 mi"). Blank is 0; anything unclear is null. */
export function parseMiles(text: string): number | null {
  return text.trim() ? (parseOdometer(text) ?? null) : 0;
}

export const COST_HINT = "Enter the cost as a number, like 84.50.";
export const MILES_HINT = "Enter the odometer as a number, like 42118.";

/**
 * Local YYYY-MM-DD: the value a date input holds, and what every spreadsheet
 * sorts correctly. (toISOString() is the UTC date, a day ahead on a US evening.)
 */
export function localDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
