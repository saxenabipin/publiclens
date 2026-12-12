#!/usr/bin/env node
/**
 * Fetches free public datasets (no API keys) and writes a compact, normalized
 * snapshot to src/data/countries.json. The app reads only that file, so pages
 * stay fully static and no external API is called when someone visits.
 *
 * Sources
 *  - World Bank WDI API  https://api.worldbank.org/v2
 *  - IMF DataMapper API  https://www.imf.org/external/datamapper/api/v1
 *  - OECD SDMX API       https://sdmx.oecd.org/public/rest  (optional)
 *
 * Usage: npm run data:refresh
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import countryToCurrency from "country-to-currency";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "src", "data", "countries.json");

const THIS_YEAR = new Date().getUTCFullYear();
const START_YEAR = 2010;
const WB = "https://api.worldbank.org/v2";
const IMF = "https://www.imf.org/external/datamapper/api/v1";
const OECD_HOUSING =
  "https://sdmx.oecd.org/public/rest/data/OECD.ECO.MPD,DSD_AN_HOUSE_PRICES@DF_HOUSE_PRICES,1.0/all" +
  "?dimensionAtObservation=AllDimensions&format=csvfilewithlabels";

// [indicator code, first year needed]. Only the price index needs long history.
const RECENT = THIS_YEAR - 9;
const WB_INDICATORS = {
  ppp: ["PA.NUS.PRVT.PP", RECENT], // PPP conversion factor, private consumption (LCU per international $)
  fx: ["PA.NUS.FCRF", RECENT], // Official exchange rate (LCU per US$, period average)
  cpi: ["FP.CPI.TOTL", START_YEAR], // Consumer price index (2010 = 100)
  inflation: ["FP.CPI.TOTL.ZG", START_YEAR], // Inflation, consumer prices (annual %)
  gniPcPpp: ["NY.GNP.PCAP.PP.CD", RECENT], // GNI per capita, PPP (current international $)
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchText(url, { tries = 6, accept = "application/json" } = {}) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, {
        headers: { accept, "user-agent": "PublicLens-data-refresh/1.0" },
        signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.text();
    } catch (err) {
      lastErr = err;
      console.warn(`  attempt ${i + 1} failed: ${err.message}`);
      await sleep(Math.min(30_000, 4000 * 2 ** i));
    }
  }
  throw lastErr;
}

const round = (n, d = 4) => (n == null ? null : Number(n.toPrecision(d + 2)));

/** World Bank country list, without regional/income aggregates. */
async function wbCountries() {
  const json = JSON.parse(await fetchText(`${WB}/country?format=json&per_page=400`));
  return json[1]
    .filter((c) => c.region?.id && c.region.id !== "NA")
    .map((c) => ({
      iso3: c.id,
      iso2: c.iso2Code,
      name: c.name,
      region: c.region.value.trim(),
      incomeGroup: c.incomeLevel?.value?.trim() ?? null,
    }));
}

const DBNOMICS = "https://api.db.nomics.world/v22";
const mirrorUsed = new Set();

/**
 * Returns Map<iso3, Record<year, number>> for one WDI indicator. Tries the World
 * Bank API first; if it keeps failing, falls back to the DBnomics mirror of WDI.
 */
async function wbIndicator(code, fromYear) {
  try {
    return await wbIndicatorDirect(code, fromYear);
  } catch (err) {
    console.warn(`  World Bank API failed for ${code} (${err.message}); trying DBnomics mirror…`);
    const out = await dbnomicsIndicator(code, fromYear);
    mirrorUsed.add(code);
    return out;
  }
}

async function dbnomicsIndicator(code, fromYear) {
  const out = new Map();
  let offset = 0;
  let total = Infinity;
  while (offset < total) {
    const dims = encodeURIComponent(JSON.stringify({ indicator: [code] }));
    const url = `${DBNOMICS}/series/WB/WDI?dimensions=${dims}&observations=1&limit=1000&offset=${offset}`;
    const json = JSON.parse(await fetchText(url, { tries: 4 }));
    const docs = json?.series?.docs ?? [];
    total = json?.series?.num_found ?? docs.length;
    if (offset === 0) console.log(`  DBnomics: ${total} series for ${code}`);
    for (const doc of docs) {
      const iso3 = /-([A-Z0-9]{3})$/.exec(doc.series_code ?? "")?.[1] ?? doc.dimensions?.country;
      if (!iso3 || !Array.isArray(doc.period)) continue;
      const series = {};
      doc.period.forEach((p, i) => {
        const y = Number(String(p).slice(0, 4));
        const v = Number(doc.value?.[i]);
        if (y >= fromYear && y <= THIS_YEAR && doc.value?.[i] !== "NA" && Number.isFinite(v)) series[y] = v;
      });
      if (Object.keys(series).length) out.set(iso3, series);
    }
    if (!docs.length) break;
    offset += docs.length;
  }
  if (out.size === 0) throw new Error(`DBnomics returned no data for ${code}`);
  return out;
}

async function wbIndicatorDirect(code, fromYear) {
  const deadline = Date.now() + 150_000; // the API can be very slow; give up and use the mirror
  const out = new Map();
  let page = 1;
  let pages = 1;
  do {
    const url = `${WB}/country/all/indicator/${code}?format=json&per_page=500&page=${page}&date=${fromYear}:${THIS_YEAR}`;
    if (Date.now() > deadline) throw new Error("World Bank API too slow");
    const json = JSON.parse(await fetchText(url, { tries: 2 }));
    pages = json[0]?.pages ?? 1;
    for (const row of json[1] ?? []) {
      if (row.value == null || !row.countryiso3code) continue;
      const series = out.get(row.countryiso3code) ?? {};
      series[row.date] = row.value;
      out.set(row.countryiso3code, series);
    }
    page++;
  } while (page <= pages);
  return out;
}

/** IMF WEO inflation (annual %, includes current-year estimates and forecasts). */
async function imfInflation() {
  const json = JSON.parse(await fetchText(`${IMF}/PCPIPCH`));
  const values = json?.values?.PCPIPCH ?? {};
  const out = new Map();
  for (const [iso3, series] of Object.entries(values)) {
    const clean = {};
    for (const [y, v] of Object.entries(series)) if (v != null) clean[y] = Number(v);
    out.set(iso3, clean);
  }
  return out;
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

/** OECD house price-to-income ratio index (2015 = 100), annual. OECD members + a few partners. */
async function oecdHousing() {
  try {
    return await oecdHousingDirect();
  } catch (err) {
    console.warn(`  OECD API failed (${err.message}); trying DBnomics mirror…`);
    const out = await oecdHousingMirror();
    mirrorUsed.add("HPI_YDH");
    return out;
  }
}

/** DBnomics mirror of OECD HOUSE_PRICES; series codes look like "A.AUS.HPI_YDH". */
async function oecdHousingMirror() {
  const out = new Map();
  let offset = 0;
  let total = Infinity;
  while (offset < total) {
    const url = `${DBNOMICS}/series/OECD/HOUSE_PRICES?observations=1&limit=1000&offset=${offset}`;
    const json = JSON.parse(await fetchText(url, { tries: 4 }));
    const docs = json?.series?.docs ?? [];
    total = json?.series?.num_found ?? docs.length;
    for (const doc of docs) {
      const m = /^A\.([A-Z0-9]{3})\.HPI_YDH$/.exec(doc.series_code ?? "");
      if (!m || !Array.isArray(doc.period)) continue;
      const series = {};
      doc.period.forEach((p, i) => {
        const v = Number(doc.value?.[i]);
        if (doc.value?.[i] !== "NA" && Number.isFinite(v)) series[String(p).slice(0, 4)] = v;
      });
      if (Object.keys(series).length) out.set(m[1], series);
    }
    if (!docs.length) break;
    offset += docs.length;
  }
  if (out.size === 0) throw new Error("DBnomics returned no OECD HPI_YDH series");
  return out;
}

async function oecdHousingDirect() {
  const csv = await fetchText(OECD_HOUSING, { accept: "application/vnd.sdmx.data+csv", tries: 2 });
  const [header, ...rows] = parseCsv(csv);
  const col = (name) => header.indexOf(name);
  const iArea = col("REF_AREA");
  const iFreq = col("FREQ");
  const iMeasure = col("MEASURE");
  const iTime = col("TIME_PERIOD");
  const iValue = col("OBS_VALUE");
  if ([iArea, iFreq, iMeasure, iTime, iValue].some((i) => i < 0)) {
    throw new Error(`Unexpected OECD CSV header: ${header.join(",")}`);
  }
  const out = new Map();
  for (const r of rows) {
    if (r[iFreq] !== "A" || r[iMeasure] !== "HPI_YDH") continue;
    const v = Number(r[iValue]);
    if (!Number.isFinite(v)) continue;
    const series = out.get(r[iArea]) ?? {};
    series[r[iTime]] = v;
    out.set(r[iArea], series);
  }
  if (out.size === 0) throw new Error("OECD response had no HPI_YDH annual rows");
  return out;
}

function latest(series, maxYear = THIS_YEAR) {
  if (!series) return null;
  const years = Object.keys(series).map(Number).filter((y) => y <= maxYear).sort((a, b) => b - a);
  return years.length ? { year: years[0], value: series[years[0]] } : null;
}

/**
 * Builds one continuous price index: World Bank CPI where it exists, extended
 * forward with IMF inflation (estimates/forecasts) up to the current year.
 * If the World Bank has no CPI, the index is built from IMF inflation alone.
 */
function buildPriceIndex(wbCpi, wbInfl, imfInfl) {
  const index = {};
  let lastActual = null;
  if (wbCpi && Object.keys(wbCpi).length) {
    for (const [y, v] of Object.entries(wbCpi)) index[y] = v;
    lastActual = Math.max(...Object.keys(wbCpi).map(Number));
  } else if (imfInfl) {
    const first = Math.max(START_YEAR, Math.min(...Object.keys(imfInfl).map(Number)));
    index[first] = 100;
    for (let y = first + 1; y <= THIS_YEAR - 2; y++) {
      const r = imfInfl[y] ?? wbInfl?.[y];
      if (r == null) break;
      index[y] = index[y - 1] * (1 + r / 100);
    }
    lastActual = Math.max(...Object.keys(index).map(Number));
  } else return null;

  for (let y = lastActual + 1; y <= THIS_YEAR; y++) {
    const r = imfInfl?.[y] ?? wbInfl?.[y];
    if (r == null || index[y - 1] == null) break;
    index[y] = index[y - 1] * (1 + r / 100);
  }
  const years = Object.keys(index).map(Number).filter((y) => y >= START_YEAR).sort((a, b) => a - b);
  // Rebase so the most recent year = 100 for readability.
  const base = index[years[years.length - 1]];
  const series = {};
  for (const y of years) series[y] = round((index[y] / base) * 100, 4);
  return { series, lastActualYear: lastActual };
}

async function main() {
  console.log("Fetching World Bank country list…");
  const countries = await wbCountries();

  const wb = {};
  // PPP and exchange rates are required. The rest are optional: if the World Bank
  // API fails for them, prices fall back to IMF inflation and the column shows "–".
  const REQUIRED = new Set(["ppp", "fx"]);
  for (const [key, [code, fromYear]] of Object.entries(WB_INDICATORS)) {
    console.log(`Fetching World Bank ${code} (${fromYear}–${THIS_YEAR})…`);
    try {
      wb[key] = await wbIndicator(code, fromYear);
    } catch (err) {
      if (REQUIRED.has(key)) throw err;
      console.warn(`World Bank ${code} failed, continuing without it: ${err.message}`);
      wb[key] = new Map();
    }
    await sleep(1000);
  }

  let imf = new Map();
  try {
    console.log("Fetching IMF inflation…");
    imf = await imfInflation();
  } catch (err) {
    console.warn(`IMF fetch failed, continuing without forecasts: ${err.message}`);
  }

  let housing = new Map();
  try {
    console.log("Fetching OECD housing indicators…");
    housing = await oecdHousing();
  } catch (err) {
    console.warn(`OECD fetch failed, continuing without housing data: ${err.message}`);
  }

  const result = [];
  for (const c of countries) {
    const ppp = wb.ppp.get(c.iso3);
    const fx = wb.fx.get(c.iso3);
    if (!ppp || !fx) continue;
    // Latest year where both PPP and the exchange rate exist, within the last 7 years.
    const commonYears = Object.keys(ppp).filter((y) => fx[y] != null).map(Number).sort((a, b) => b - a);
    const year = commonYears[0];
    if (!year || year < THIS_YEAR - 7) continue;

    const prices = buildPriceIndex(wb.cpi.get(c.iso3), wb.inflation.get(c.iso3), imf.get(c.iso3));
    if (!prices) continue;

    const infl = latest(wb.inflation.get(c.iso3));
    const imfSeries = imf.get(c.iso3);
    const gni = latest(wb.gniPcPpp.get(c.iso3));
    const h = housing.get(c.iso3);
    const hLatest = latest(h);

    result.push({
      iso3: c.iso3,
      iso2: c.iso2,
      name: c.name,
      region: c.region,
      incomeGroup: c.incomeGroup,
      currency: countryToCurrency[c.iso2] ?? null,
      ppp: { year, value: round(ppp[year]) },
      fx: { year, value: round(fx[year]) },
      priceLevel: round(ppp[year] / fx[year], 3),
      inflation: infl ? { year: infl.year, value: round(infl.value, 2) } : null,
      inflationNow:
        imfSeries?.[THIS_YEAR] != null ? { year: THIS_YEAR, value: round(imfSeries[THIS_YEAR], 2), estimate: true } : null,
      gniPerCapitaPpp: gni ? { year: gni.year, value: Math.round(gni.value) } : null,
      priceIndex: prices.series,
      priceIndexActualThrough: prices.lastActualYear,
      housing: hLatest
        ? {
            year: hLatest.year,
            priceToIncome2015: round(hLatest.value, 3),
            series: Object.fromEntries(
              Object.entries(h).filter(([y]) => Number(y) >= 2010).map(([y, v]) => [y, round(v, 3)]),
            ),
          }
        : null,
    });
  }

  result.sort((a, b) => a.name.localeCompare(b.name));
  if (result.length < 100) throw new Error(`Only ${result.length} countries had data; refusing to overwrite snapshot.`);

  const payload = {
    meta: {
      source: "live",
      generatedAt: new Date().toISOString(),
      countryCount: result.length,
      sources: [
        {
          name: mirrorUsed.size ? "World Bank World Development Indicators (some series via the DBnomics mirror)" : "World Bank World Development Indicators",
          url: "https://data.worldbank.org/",
          indicators: Object.values(WB_INDICATORS).map(([code]) => code),
        },
        { name: "IMF World Economic Outlook (DataMapper)", url: "https://www.imf.org/external/datamapper/PCPIPCH", indicators: ["PCPIPCH"], ok: imf.size > 0 },
        { name: `OECD Analytical House Price Indicators${mirrorUsed.has("HPI_YDH") ? " (via the DBnomics mirror)" : ""}`, url: "https://data-explorer.oecd.org/", indicators: ["HPI_YDH"], ok: housing.size > 0 },
      ],
    },
    countries: result,
  };

  await mkdir(path.dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(payload, null, 1) + "\n");
  console.log(`Wrote ${result.length} countries to ${path.relative(ROOT, OUT)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
