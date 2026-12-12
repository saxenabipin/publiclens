import type { Metadata } from "next";
import { dataset } from "@/lib/data";

export const metadata: Metadata = { title: "Data & methods · PublicLens" };

export default function Methods() {
  const { meta } = dataset;
  return (
    <article className="max-w-3xl space-y-8 leading-relaxed">
      <header>
        <h1 className="font-display text-3xl font-semibold">Data &amp; methods</h1>
        <p className="mt-2 text-muted">
          Snapshot: {meta.source === "sample" ? "sample placeholder data" : `refreshed ${meta.generatedAt.slice(0, 10)}`}, {meta.countryCount} countries.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">How the salary comparison works</h2>
        <p>
          We use the World Bank&apos;s <strong>purchasing power parity (PPP) factor for household consumption</strong>. It says how many units of local
          currency buy the same basket of goods and services that one US dollar buys in the United States. Dividing your salary by your home country&apos;s
          factor and multiplying by the other country&apos;s factor gives the salary with the same buying power there.
        </p>
        <p>
          The &quot;at exchange rate&quot; figure is a plain currency conversion at the official average exchange rate for the same year. The gap
          between the two is what most salary converters miss.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">How the inflation chart works</h2>
        <p>
          We chain the World Bank consumer price index for each country and extend it to the current year with IMF World Economic Outlook inflation
          estimates. Years after the last measured figure are shaded and labelled as estimates. Each line is in the country&apos;s own currency.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Limitations</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>These are national averages. Big cities, especially their rents, are often far more expensive than the country average.</li>
          <li>PPP figures are published with a lag of one to two years. Each number shows the year it comes from.</li>
          <li>Taxes, social security, healthcare and school costs differ a lot between countries and are not included.</li>
          <li>Housing affordability comes from the OECD and covers OECD members and a few partner countries only.</li>
          <li>Where official exchange rates differ from market rates (for example under currency controls), conversions can mislead.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Sources</h2>
        <ul className="space-y-2">
          {meta.sources.map((s) => (
            <li key={s.name}>
              <a href={s.url} className="font-medium underline underline-offset-2" target="_blank" rel="noreferrer">
                {s.name}
              </a>
              {s.indicators.length > 0 && <span className="text-muted"> · {s.indicators.join(", ")}</span>}
              {s.ok === false && <span className="text-muted"> · unavailable at last refresh</span>}
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">All sources are free and need no API key. Data is refreshed weekly by a GitHub Action and baked into the site at build time.</p>
      </section>
    </article>
  );
}
