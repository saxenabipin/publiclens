import type { Dataset } from "@/lib/types";

export function DataNotice({ meta }: { meta: Dataset["meta"] }) {
  if (meta.source === "sample") {
    return (
      <div role="status" className="rounded-xl border border-[var(--warn)] px-4 py-3 text-sm">
        <strong>Sample data.</strong> These are rough placeholder figures for {meta.countryCount} countries so the layout can be previewed.
        Run <code className="font-mono">npm run data:refresh</code> to load real World Bank, IMF and OECD data.
      </div>
    );
  }
  const updated = meta.generatedAt.slice(0, 10);
  return (
    <p className="text-sm text-muted">
      {meta.countryCount} countries · data refreshed {updated} · official statistics lag by 1 to 2 years, and recent years use IMF estimates.
    </p>
  );
}
