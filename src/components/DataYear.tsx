export function DataYear({ label, year, estimate }: { label: string; year: number; estimate?: boolean }) {
  return (
    <span className="badge" title={estimate ? "Estimate or forecast; may be revised" : "Latest published figure"}>
      <span className={`h-1.5 w-1.5 rounded-full ${estimate ? "bg-[var(--warn)]" : "bg-[var(--ok)]"}`} aria-hidden />
      {label}: {year}
      {estimate ? " (estimate)" : " data"}
    </span>
  );
}
