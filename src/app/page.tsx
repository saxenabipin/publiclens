import { dataset } from "@/lib/data";
import { PaycheckExplorer } from "@/components/PaycheckExplorer";
import { DataNotice } from "@/components/DataNotice";

export default function Home() {
  return (
    <div className="flex flex-col gap-6">
      <div className="max-w-3xl">
        <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">What is your paycheck really worth somewhere else?</h1>
        <p className="mt-3 text-lg text-muted">
          Exchange rates tell you how much money you&apos;d have. Prices decide how far it goes. Enter your salary and compare up to three countries.
        </p>
      </div>
      <DataNotice meta={dataset.meta} />
      <PaycheckExplorer data={dataset} />
    </div>
  );
}
