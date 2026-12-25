import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** shadcn/ui class-name helper: conditional classes + Tailwind merge. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format a server-side price (integer minor units) for display.
 * Display only - the charged amount is always computed server-side.
 */
export function formatPriceMinor(priceMinor: number, currency = "BDT"): string {
  const major = priceMinor / 100;
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(major);
}
