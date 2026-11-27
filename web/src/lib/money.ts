// Fees in their original currency, with an approximate US dollar amount.
import rates from "../../../config/exchange_rates.json";
import type { Cost } from "../types";

export const RATES: Record<string, number> = rates.rates;
export const RATE_DATE: string = rates.date;
export const LOW_COST_MAX_USD: number = rates.lowCostMaxUsd;

const SYMBOL: Record<string, string> = { PHP: "\u20b1", USD: "US$" };

export function toUsd(amount: number, currency: string): number | null {
  const rate = RATES[currency];
  if (!rate) return null;
  return amount / rate;
}

function fmt(amount: number, currency: string): string {
  const rounded = currency === "USD" ? Math.round(amount) : Math.round(amount);
  return `${SYMBOL[currency] ?? currency + " "}${rounded.toLocaleString("en-US")}`;
}

/** True when the listing says it is free (cost.free, or a "free" payment option for organizations). */
export function isFree(cost: Cost | undefined, payment: string[] = []): boolean {
  return cost?.free === true || payment.includes("free");
}

/** Lowest stated fee in USD, 0 when free, null when unknown. */
export function minUsd(cost: Cost | undefined, payment: string[] = []): number | null {
  if (isFree(cost, payment)) return 0;
  if (!cost || cost.amountMin == null || !cost.currency) return null;
  return toUsd(cost.amountMin, cost.currency);
}

/** Free, sliding scale, or a stated minimum fee at or under the low-cost line. */
export function isLowCost(cost: Cost | undefined, payment: string[] = []): boolean {
  if (isFree(cost, payment)) return true;
  if (cost?.slidingScale) return true;
  const usd = minUsd(cost, payment);
  return usd != null && usd <= LOW_COST_MAX_USD;
}

export interface FeeText {
  main: string; // "\u20b11,500 to \u20b12,500 per session"
  approx: string | null; // "US$24 to US$39"
}

export function feeText(cost: Cost | undefined, words: { to: string; per: Record<string, string>; free: string; sliding: string }): FeeText | null {
  if (!cost) return null;
  if (cost.free) return { main: words.free, approx: null };
  if (cost.amountMin == null || !cost.currency) {
    return cost.slidingScale ? { main: words.sliding, approx: null } : null;
  }
  const cur = cost.currency;
  const lo = cost.amountMin;
  const hi = cost.amountMax != null && cost.amountMax !== lo ? cost.amountMax : null;
  const unit = cost.unit ? ` ${words.per[cost.unit] ?? ""}`.trimEnd() : "";
  let main = hi != null ? `${fmt(lo, cur)} ${words.to} ${fmt(hi, cur)}` : fmt(lo, cur);
  main += unit;
  if (cost.slidingScale) main += `; ${words.sliding.toLowerCase()}`;
  let approx: string | null = null;
  if (cur !== "USD") {
    const a = toUsd(lo, cur);
    const b = hi != null ? toUsd(hi, cur) : null;
    if (a != null) approx = b != null ? `${fmt(a, "USD")} ${words.to} ${fmt(b, "USD")}` : fmt(a, "USD");
  }
  return { main, approx };
}
