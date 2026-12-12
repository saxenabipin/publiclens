import type { Country } from "@/lib/types";
import { cumulativeInflation, marketConversion, pppEquivalent, relativePriceLevel, roundSig } from "@/lib/calc";
import { money, num, pct } from "@/lib/format";
import type { Selected } from "./PaycheckExplorer";

export function ComparisonTable({ selected, home, salary, baseYear }: { selected: Selected[]; home: Country; salary: number; baseYear: number }) {
  return (
    <section className="card overflow-hidden" aria-labelledby="table-title">
      <div className="p-5 pb-3 sm:px-6">
        <h2 id="table-title" className="text-lg font-semibold">
          Side by side
        </h2>
        <p className="mt-1 text-sm text-muted">Every figure shows the year it comes from. Hover a column heading for what it means.</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead className="border-y border-[var(--border)] bg-[var(--estimate)] text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-5 py-3 font-medium sm:px-6">Country</th>
              <th className="px-3 py-3 text-right font-medium" title="Salary needed there to match your current lifestyle, using purchasing power parity">Salary you&apos;d need</th>
              <th className="px-3 py-3 text-right font-medium" title="Your salary converted at the official exchange rate">At exchange rate</th>
              <th className="px-3 py-3 text-right font-medium" title="Household price level compared with your home country">Prices vs. home</th>
              <th className="px-3 py-3 text-right font-medium" title="Consumer price inflation in the latest full year">Inflation</th>
              <th className="px-3 py-3 text-right font-medium" title="Cumulative change in consumer prices since the selected year">Prices since {baseYear}</th>
              <th className="px-3 py-3 text-right font-medium" title="Gross national income per person, adjusted for prices (international $)">Avg. income / person</th>
              <th className="px-5 py-3 text-right font-medium sm:px-6" title="House price-to-income ratio compared with 2015 (OECD). Above 100 means homes got less affordable.">Home affordability vs. 2015</th>
            </tr>
          </thead>
          <tbody>
            {selected.map(({ country: c, color, isHome }) => {
              const cum = cumulativeInflation(c, baseYear);
              return (
                <tr key={c.iso3} className="border-b border-[var(--border)] last:border-0">
                  <th scope="row" className="px-5 py-3 font-medium sm:px-6">
                    <span className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
                      {c.name}
                      {isHome && <span className="badge">home</span>}
                    </span>
                  </th>
                  <td className="px-3 py-3 text-right tabular-nums font-semibold">
                    {money(isHome ? salary : roundSig(pppEquivalent(salary, home, c)), c.currency)}
                    <Yr y={c.ppp.year} />
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {money(isHome ? salary : roundSig(marketConversion(salary, home, c)), c.currency)}
                    <Yr y={c.fx.year} />
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{isHome ? "–" : pct(relativePriceLevel(home, c), { signed: true })}</td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {c.inflation ? pct(c.inflation.value / 100, { digits: 1 }) : "–"}
                    {c.inflation && <Yr y={c.inflation.year} />}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{cum == null ? "–" : pct(cum, { signed: true })}</td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {c.gniPerCapitaPpp ? `$${num(c.gniPerCapitaPpp.value)}` : "–"}
                    {c.gniPerCapitaPpp && <Yr y={c.gniPerCapitaPpp.year} />}
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums sm:px-6">
                    {c.housing ? (
                      <>
                        {num(c.housing.priceToIncome2015)}
                        <Yr y={c.housing.year} />
                      </>
                    ) : (
                      <span className="text-muted" title="OECD publishes this for OECD members and a few partners only">not covered</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Yr({ y }: { y: number }) {
  return <span className="ml-1.5 text-[11px] font-normal text-muted">’{String(y).slice(2)}</span>;
}
