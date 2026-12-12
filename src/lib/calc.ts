import type { Country } from "./types";

/** Salary in `to`'s local currency that buys the same basket as `salary` does in `from`. */
export function pppEquivalent(salary: number, from: Country, to: Country): number {
  return (salary / from.ppp.value) * to.ppp.value;
}

/** Straight currency conversion at the official exchange rate. */
export function marketConversion(salary: number, from: Country, to: Country): number {
  return (salary / from.fx.value) * to.fx.value;
}

export function toUsd(amount: number, c: Country): number {
  return amount / c.fx.value;
}

/** How expensive `to` is relative to `from` (e.g. -0.38 = 38% cheaper). */
export function relativePriceLevel(from: Country, to: Country): number {
  return to.priceLevel / from.priceLevel - 1;
}

export function latestIndexYear(c: Country): number {
  return Math.max(...Object.keys(c.priceIndex).map(Number));
}

export function firstIndexYear(c: Country): number {
  return Math.min(...Object.keys(c.priceIndex).map(Number));
}

/** Cumulative price change from `baseYear` to the latest year (0.25 = prices up 25%). */
export function cumulativeInflation(c: Country, baseYear: number): number | null {
  const base = c.priceIndex[String(baseYear)];
  const now = c.priceIndex[String(latestIndexYear(c))];
  if (base == null || now == null) return null;
  return now / base - 1;
}

/** What a fixed amount from `baseYear` is worth in that year's money, per year (base = 100). */
export function purchasingPowerSeries(c: Country, baseYear: number): { year: number; value: number }[] {
  const base = c.priceIndex[String(baseYear)];
  if (base == null) return [];
  return Object.entries(c.priceIndex)
    .map(([y, v]) => ({ year: Number(y), value: (base / v) * 100 }))
    .filter((p) => p.year >= baseYear)
    .sort((a, b) => a.year - b.year);
}

/** Rounds to a "nice" salary figure (2 significant digits for big numbers). */
export function niceRound(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  const mag = Math.pow(10, Math.max(0, Math.floor(Math.log10(n)) - 1));
  return Math.round(n / mag) * mag;
}

/** Rounds to `digits` significant figures so estimates don't look falsely precise. */
export function roundSig(n: number, digits = 3): number {
  if (!Number.isFinite(n) || n === 0) return n;
  const mag = Math.pow(10, Math.floor(Math.log10(Math.abs(n))) - digits + 1);
  return Math.round(n / mag) * mag;
}
