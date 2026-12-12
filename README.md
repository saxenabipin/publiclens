# PublicLens · Paycheck Power

**What is your paycheck really worth somewhere else?** Enter your salary and home country, pick up to three other countries, and see:

- the salary you'd need there to keep the same lifestyle (purchasing power parity), next to a plain exchange-rate conversion;
- how much inflation has eaten into your money since a year you choose;
- how everyday prices, average incomes and home affordability compare.

Everything runs on free public data with no API keys, and the site is fully static, so it stays well inside Vercel's free tier.

## Data sources

| Source | What we use | Notes |
| --- | --- | --- |
| [World Bank WDI API](https://datahelpdesk.worldbank.org/knowledgebase/articles/889392) | PPP factor for private consumption (`PA.NUS.PRVT.PP`), official exchange rate (`PA.NUS.FCRF`), CPI (`FP.CPI.TOTL`), inflation (`FP.CPI.TOTL.ZG`), GNI per capita PPP (`NY.GNP.PCAP.PP.CD`) | ~1–2 year publication lag |
| [IMF DataMapper API](https://www.imf.org/external/datamapper/api/help) | WEO inflation `PCPIPCH` | Extends CPI to the current year; marked as estimates |
| [OECD SDMX API](https://data-explorer.oecd.org/) | House price-to-income ratio `HPI_YDH` (2015 = 100) | OECD members and some partners only; optional |

## How data flows

```
scripts/refresh-data.mjs ──fetch──▶ World Bank / IMF / OECD
        │ normalize + validate
        ▼
src/data/countries.json  (committed snapshot)
        │ imported at build time
        ▼
Next.js static pages ──▶ Vercel CDN (no runtime API calls)
```

`.github/workflows/refresh-data.yml` runs the script every Monday, checks the site still builds, and commits the new snapshot. The commit triggers a Vercel deploy. If a source is down, the script keeps the optional ones out and refuses to overwrite the snapshot when core data is missing.

The repository starts with a small **sample** snapshot (clearly labelled in the UI) so the app works before the first refresh.

## Local development

Requires Node.js 20.9 or newer.

```bash
npm install
npm run data:refresh   # optional: fetch real data (needs internet access)
npm run dev            # http://localhost:3000
```

Other scripts:

```bash
npm run lint
npm run typecheck
npm run build
```

No environment variables are needed.

## Deploying to Vercel

1. Import this GitHub repository in Vercel (framework preset: Next.js, no settings to change).
2. Every pull request gets a preview deployment; merging to `main` deploys to production.

## Project layout

```
src/app/            pages (/ and /methods)
src/components/     UI: controls, hero card, charts, comparison table
src/lib/            data loading, calculations, formatting
src/data/           committed data snapshot
scripts/            data refresh script
.github/workflows/  CI and weekly data refresh
```

## Methodology and limitations

See the in-app **Data & methods** page. In short: figures are national averages, not city prices; taxes and public services are not included; and every number shows the year it comes from.
