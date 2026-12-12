import type { Country } from "@/lib/types";
import { marketConversion, pppEquivalent, relativePriceLevel, roundSig } from "@/lib/calc";
import { money, pct } from "@/lib/format";
import { DataYear } from "./DataYear";

export function HeroCard({ salary, home, target }: { salary: number; home: Country; target: Country }) {
  const needed = roundSig(pppEquivalent(salary, home, target));
  const market = roundSig(marketConversion(salary, home, target));
  const rel = relativePriceLevel(home, target);
  const cheaper = rel < 0;
  const gap = market - needed;
  const year = Math.min(home.ppp.year, target.ppp.year);
  const sameCurrency = home.currency && home.currency === target.currency;

  return (
    <section aria-live="polite" className="card hero overflow-hidden p-6 sm:p-8">
      <p className="text-sm font-medium uppercase tracking-wide text-muted">To live the way you do now in {target.name}</p>
      <p className="mt-2 font-display text-4xl font-semibold tabular-nums sm:text-6xl">
        {money(needed, target.currency)}
        <span className="ml-2 align-middle text-base font-normal text-muted sm:text-lg">a year</span>
      </p>
      <p className="mt-1 text-muted">
        buys about what {money(salary, home.currency)} does in {home.name}
        {!sameCurrency && target.currency && <> ({money(roundSig(needed / target.fx.value), "USD")} in US dollars)</>}.
      </p>

      <p className="mt-5 max-w-3xl text-lg leading-relaxed">
        {Math.abs(rel) < 0.03 ? (
          <>Everyday prices in {target.name} are about the same as in {home.name}, so a similar salary keeps a similar lifestyle.</>
        ) : (
          <>
            Everyday prices in {target.name} are about <strong>{pct(Math.abs(rel))} {cheaper ? "lower" : "higher"}</strong> than in{" "}
            {home.name}.{" "}
            {sameCurrency ? (
              <>Because you&apos;d be paid in the same currency, that difference is the whole story.</>
            ) : (
              <>
                Converting your salary at the exchange rate gives {money(market, target.currency)}, which is{" "}
                <strong>
                  {money(Math.abs(gap), target.currency)} {gap > 0 ? "more" : "less"}
                </strong>{" "}
                than you&apos;d need.
              </>
            )}
          </>
        )}
      </p>

      <div className="mt-5 flex flex-wrap gap-2 text-xs">
        <DataYear label="Price comparison" year={year} />
        <span className="badge">National average, not a specific city</span>
        <span className="badge">Rent and housing costs vary more than this</span>
      </div>
    </section>
  );
}
