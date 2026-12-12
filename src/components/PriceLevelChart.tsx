"use client";

import { Bar, BarChart, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Country } from "@/lib/types";
import type { Selected } from "./PaycheckExplorer";

export function PriceLevelChart({ selected, home }: { selected: Selected[]; home: Country }) {
  const data = selected.map((s) => ({
    name: s.country.name,
    value: Math.round((s.country.priceLevel / home.priceLevel) * 100),
    color: s.color,
  }));
  const max = Math.max(120, ...data.map((d) => d.value + 15));

  return (
    <div className="mt-4 w-full" style={{ height: 56 * data.length + 30 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 36, bottom: 4, left: 4 }} barCategoryGap={10}>
          <XAxis type="number" domain={[0, max]} hide />
          <YAxis type="category" dataKey="name" width={110} tickLine={false} axisLine={false} tick={{ fill: "var(--foreground)", fontSize: 13 }} />
          <ReferenceLine x={100} stroke="var(--text-secondary)" strokeDasharray="3 3" />
          <Tooltip
            cursor={{ fill: "var(--estimate)" }}
            contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 13 }}
            itemStyle={{ color: "var(--foreground)" }}
            labelStyle={{ color: "var(--foreground)", fontWeight: 600 }}
            formatter={(v) => [`${v} (${home.name} = 100)`, "Price level"]}
          />
          <Bar dataKey="value" radius={[0, 4, 4, 0]} isAnimationActive={false} maxBarSize={28}>
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
            <LabelList dataKey="value" position="right" fill="var(--foreground)" fontSize={13} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
