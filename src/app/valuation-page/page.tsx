import { Metadata } from "next";

import { ErrorBoundary } from "@/features/ErrorBoundery";
import { PriceEstimator } from "@/widgets/PriceEstimator";

export const metadata: Metadata = {
  title: "Property valuation",
  description: "Machine learning estimate of a residential property price",
};

export default function ValuationPage() {
  return (
    <div className="mt-2 w-full">
      <ErrorBoundary>
        <PriceEstimator />
      </ErrorBoundary>
    </div>
  );
}
