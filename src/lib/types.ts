export type YearValue = { year: number; value: number };

export type Country = {
  iso3: string;
  iso2: string;
  name: string;
  region: string;
  incomeGroup: string | null;
  currency: string | null;
  /** PPP conversion factor, private consumption (local currency per international $). */
  ppp: YearValue;
  /** Official exchange rate (local currency per US$). */
  fx: YearValue;
  /** ppp / fx. Roughly 1.0 for the United States; 0.5 means prices about half of US levels. */
  priceLevel: number;
  inflation: YearValue | null;
  inflationNow: (YearValue & { estimate: boolean }) | null;
  gniPerCapitaPpp: YearValue | null;
  /** Consumer price index rebased so the latest year = 100. */
  priceIndex: Record<string, number>;
  /** Last year of measured CPI; later years are IMF estimates or forecasts. */
  priceIndexActualThrough: number;
  housing: {
    year: number;
    /** House price-to-income ratio, indexed 2015 = 100. */
    priceToIncome2015: number;
    series: Record<string, number>;
  } | null;
};

export type DataSource = { name: string; url: string; indicators: string[]; ok?: boolean };

export type Dataset = {
  meta: {
    source: "live" | "sample";
    generatedAt: string;
    countryCount: number;
    sources: DataSource[];
  };
  countries: Country[];
};
