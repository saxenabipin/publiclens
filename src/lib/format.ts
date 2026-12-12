const LOCALE = "en-US";

export function money(amount: number, currency: string | null, opts: { compact?: boolean } = {}): string {
  if (!Number.isFinite(amount)) return "–";
  const compact = opts.compact && Math.abs(amount) >= 100_000;
  if (!currency) {
    return new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0, notation: compact ? "compact" : "standard" }).format(amount) + " (local)";
  }
  return new Intl.NumberFormat(LOCALE, {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: compact ? 1 : 0,
    minimumFractionDigits: 0,
    notation: compact ? "compact" : "standard",
  }).format(amount);
}

export function pct(x: number | null | undefined, opts: { signed?: boolean; digits?: number } = {}): string {
  if (x == null || !Number.isFinite(x)) return "–";
  const s = new Intl.NumberFormat(LOCALE, {
    style: "percent",
    maximumFractionDigits: opts.digits ?? 0,
    signDisplay: opts.signed ? "exceptZero" : "auto",
  }).format(x);
  return s;
}

export function num(x: number | null | undefined, digits = 0): string {
  if (x == null || !Number.isFinite(x)) return "–";
  return new Intl.NumberFormat(LOCALE, { maximumFractionDigits: digits }).format(x);
}
