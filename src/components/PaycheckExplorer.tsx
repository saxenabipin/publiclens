"use client";

import { useMemo, useState } from "react";
import type { Country, Dataset } from "@/lib/types";
import { cumulativeInflation, firstIndexYear, latestIndexYear, marketConversion, niceRound, relativePriceLevel, roundSig } from "@/lib/calc";
import { money, pct } from "@/lib/format";
import { HOME_COLOR, MAX_COMPARE, SLOT_COLORS } from "./palette";
import { HeroCard } from "./HeroCard";
import { ErosionChart } from "./ErosionChart";
import { PriceLevelChart } from "./PriceLevelChart";
import { ComparisonTable } from "./ComparisonTable";

export type Compare = { iso3: string; slot: number };

export type Selected = { country: Country; color: string; isHome: boolean };

const DEFAULT_HOME = "USA";
const DEFAULT_COMPARE = ["PRT", "DEU", "IND"];
const DEFAULT_SALARY = 75_000;

export function PaycheckExplorer({ data }: { data: Dataset }) {
  const byIso = useMemo(() => new Map(data.countries.map((c) => [c.iso3, c])), [data]);
  const sorted = data.countries;

  const fallbackHome = byIso.has(DEFAULT_HOME) ? DEFAULT_HOME : sorted[0].iso3;
  const [homeIso, setHomeIso] = useState(fallbackHome);
  const [salary, setSalary] = useState(DEFAULT_SALARY);
  const [compare, setCompare] = useState<Compare[]>(() =>
    DEFAULT_COMPARE.filter((iso) => byIso.has(iso) && iso !== fallbackHome).map((iso3, slot) => ({ iso3, slot })),
  );

  const home = byIso.get(homeIso)!;
  const latestYear = latestIndexYear(home);
  const earliestYear = firstIndexYear(home);
  const [baseYear, setBaseYear] = useState(Math.max(earliestYear, 2019));
  const effectiveBase = Math.min(Math.max(baseYear, earliestYear), latestYear - 1);

  const targets: Selected[] = compare
    .map((c) => ({ country: byIso.get(c.iso3)!, color: SLOT_COLORS[c.slot], isHome: false }))
    .filter((s) => s.country);
  const all: Selected[] = [{ country: home, color: HOME_COLOR, isHome: true }, ...targets];

  function changeHome(iso3: string) {
    const next = byIso.get(iso3);
    if (!next) return;
    setSalary((s) => niceRound(marketConversion(s, home, next)));
    setHomeIso(iso3);
    setCompare((cs) => cs.filter((c) => c.iso3 !== iso3));
  }

  function addCompare(iso3: string) {
    if (!iso3 || iso3 === homeIso) return;
    setCompare((cs) => {
      if (cs.some((c) => c.iso3 === iso3) || cs.length >= MAX_COMPARE) return cs;
      const used = new Set(cs.map((c) => c.slot));
      const slot = [0, 1, 2].find((s) => !used.has(s)) ?? 0;
      return [...cs, { iso3, slot }];
    });
  }

  function removeCompare(iso3: string) {
    setCompare((cs) => cs.filter((c) => c.iso3 !== iso3));
  }

  const lead = targets[0]?.country;
  const homeInflation = cumulativeInflation(home, effectiveBase);
  const yearOptions: number[] = [];
  for (let y = latestYear - 1; y >= earliestYear; y--) yearOptions.push(y);

  return (
    <div className="flex flex-col gap-8">
      {/* Controls */}
      <section aria-label="Your situation" className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-4 text-lg leading-relaxed">
          <span className="text-muted">I earn</span>
          <label className="flex items-center gap-2">
            <span className="sr-only">Yearly salary</span>
            <span className="text-sm font-medium text-muted">{home.currency ?? "local"}</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              step={1000}
              value={salary}
              onChange={(e) => setSalary(Math.max(0, Number(e.target.value) || 0))}
              className="field w-40 tabular-nums"
            />
          </label>
          <span className="text-muted">a year in</span>
          <label>
            <span className="sr-only">Home country</span>
            <select value={homeIso} onChange={(e) => changeHome(e.target.value)} className="field max-w-[16rem]">
              {sorted.map((c) => (
                <option key={c.iso3} value={c.iso3}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-medium text-muted">Compare with</span>
          {targets.map((t) => (
            <span key={t.country.iso3} className="chip">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.color }} aria-hidden />
              {t.country.name}
              <button
                type="button"
                onClick={() => removeCompare(t.country.iso3)}
                className="ml-1 rounded px-1 text-muted hover:text-foreground"
                aria-label={`Remove ${t.country.name}`}
              >
                ×
              </button>
            </span>
          ))}
          {compare.length < MAX_COMPARE && (
            <label>
              <span className="sr-only">Add a country to compare</span>
              <select value="" onChange={(e) => addCompare(e.target.value)} className="field py-1.5 text-sm">
                <option value="">+ Add country</option>
                {sorted
                  .filter((c) => c.iso3 !== homeIso && !compare.some((x) => x.iso3 === c.iso3))
                  .map((c) => (
                    <option key={c.iso3} value={c.iso3}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </div>
      </section>

      {/* Hero insight */}
      {lead ? (
        <HeroCard salary={salary} home={home} target={lead} />
      ) : (
        <div className="card p-6 text-muted">Add a country above to see what your salary is worth there.</div>
      )}

      {/* Visuals */}
      <div className="grid gap-6 lg:grid-cols-5">
        <section className="card p-5 sm:p-6 lg:col-span-3" aria-labelledby="erosion-title">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="erosion-title" className="text-lg font-semibold">
              What inflation has done to your money
            </h2>
            <label className="flex items-center gap-2 text-sm text-muted">
              Since
              <select value={effectiveBase} onChange={(e) => setBaseYear(Number(e.target.value))} className="field py-1 text-sm">
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {homeInflation != null && (
            <p className="mt-2 text-[15px] leading-relaxed">
              Prices in {home.name} are up <strong>{pct(homeInflation)}</strong> since {effectiveBase}. A salary of{" "}
              {money(salary, home.currency)} back then would need to be{" "}
              <strong>{money(roundSig(salary * (1 + homeInflation)), home.currency)}</strong> in {latestYear} to buy the same things.
            </p>
          )}
          <ErosionChart selected={all} baseYear={effectiveBase} />
        </section>

        <section className="card p-5 sm:p-6 lg:col-span-2" aria-labelledby="prices-title">
          <h2 id="prices-title" className="text-lg font-semibold">
            Everyday prices vs. {home.name}
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">
            Household price level, {home.name} = 100. Lower bars mean your money stretches further.
          </p>
          <PriceLevelChart selected={all} home={home} />
          {lead && (
            <p className="mt-2 text-sm text-muted">
              {lead.name} is {pct(Math.abs(relativePriceLevel(home, lead)))}{" "}
              {relativePriceLevel(home, lead) < 0 ? "cheaper" : "more expensive"} than {home.name}.
            </p>
          )}
        </section>
      </div>

      <ComparisonTable selected={all} home={home} salary={salary} baseYear={effectiveBase} />
    </div>
  );
}
