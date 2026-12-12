"use client";

import { CartesianGrid, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { latestIndexYear, purchasingPowerSeries } from "@/lib/calc";
import type { Selected } from "./PaycheckExplorer";

type Row = { year: number } & Record<string, number>;

export function ErosionChart({ selected, baseYear }: { selected: Selected[]; baseYear: number }) {
  const rows = new Map<number, Row>();
  for (const s of selected) {
    for (const p of purchasingPowerSeries(s.country, baseYear)) {
      const row = rows.get(p.year) ?? ({ year: p.year } as Row);
      row[s.country.iso3] = Math.round(p.value * 10) / 10;
      rows.set(p.year, row);
    }
  }
  const data = [...rows.values()].sort((a, b) => a.year - b.year);
  const lastYear = Math.max(...selected.map((s) => latestIndexYear(s.country)));
  const actualThrough = Math.min(...selected.map((s) => s.country.priceIndexActualThrough));
  const minValue = Math.min(...data.flatMap((r) => selected.map((s) => r[s.country.iso3]).filter((v) => v != null)));
  const yMin = Math.max(0, Math.floor(minValue / 10) * 10);
  const step = 100 - yMin > 40 ? 20 : 10;
  const ticks: number[] = [];
  for (let t = 100; t >= yMin; t -= step) ticks.unshift(t);
  const names = new Map(selected.map((s) => [s.country.iso3, s.country.name]));

  return (
    <figure className="mt-4">
      <div className="h-72 w-full" role="img" aria-label={`Purchasing power of money held since ${baseYear}, by country. Table below has the figures.`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            {actualThrough < lastYear && (
              <ReferenceArea
                x1={Math.max(actualThrough, baseYear)}
                x2={lastYear}
                fill="var(--estimate)"
                fillOpacity={1}
                label={{ value: "Estimates", position: "insideTopRight", fill: "var(--text-secondary)", fontSize: 11 }}
              />
            )}
            <XAxis dataKey="year" type="number" domain={["dataMin", "dataMax"]} allowDecimals={false} tickLine={false} axisLine={{ stroke: "var(--grid)" }} tick={{ fill: "var(--text-secondary)", fontSize: 12 }} />
            <YAxis tickLine={false} axisLine={false} width={44} tick={{ fill: "var(--text-secondary)", fontSize: 12 }} domain={[ticks[0], 100]} ticks={ticks} allowDataOverflow />
            <Tooltip
              cursor={{ stroke: "var(--text-secondary)", strokeDasharray: "3 3" }}
              contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 13 }}
              labelStyle={{ color: "var(--foreground)", fontWeight: 600 }}
              itemStyle={{ color: "var(--foreground)" }}
              formatter={(v, key) => [`${v} of 100 still buys`, names.get(String(key)) ?? String(key)]}
              labelFormatter={(y) => `${y}${Number(y) > actualThrough ? " (estimate)" : ""}`}
            />
            {selected.map((s) => (
              <Line
                key={s.country.iso3}
                type="monotone"
                dataKey={s.country.iso3}
                name={s.country.name}
                stroke={s.color}
                strokeWidth={s.isHome ? 2.5 : 2}
                dot={false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--surface)" }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
        {selected.map((s) => (
          <span key={s.country.iso3} className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded" style={{ background: s.color }} aria-hidden />
            {s.country.name}
            {s.isHome ? " (home)" : ""}
          </span>
        ))}
        <span className="basis-full text-xs">
          Each line shows how much of 100 units of local money from {baseYear} still buys, in that country&apos;s own currency.
        </span>
      </figcaption>
    </figure>
  );
}
