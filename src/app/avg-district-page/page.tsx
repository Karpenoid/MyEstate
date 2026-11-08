import { Metadata } from "next";

import { ErrorBoundary } from "@/features/ErrorBoundery";
import { getCityPricePerSqft, getDistrictStats, loadDataset } from "@/modules/valuation/server";
import { DistrictPrices } from "@/widgets/DistrictPrices";

export const metadata: Metadata = {
  title: "Avg prices by district",
  description: "Average property prices by district",
};

export default function DistrictPricesPage() {
  const { records } = loadDataset();

  return (
    <div className="mt-2 w-full">
      <ErrorBoundary>
        <DistrictPrices
          stats={getDistrictStats(records)}
          datasetSize={records.length}
          cityPricePerSqft={getCityPricePerSqft(records)}
        />
      </ErrorBoundary>
    </div>
  );
}
