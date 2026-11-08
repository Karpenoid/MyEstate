import { Metadata } from "next";

import { ErrorBoundary } from "@/features/ErrorBoundery";
import { ResearchReport } from "@/widgets/ResearchReport";

export const metadata: Metadata = {
  title: "ML research",
  description: "Comparative study of machine learning methods for property valuation",
};

export default function ResearchPage() {
  return (
    <div className="mt-2 w-full">
      <ErrorBoundary>
        <ResearchReport />
      </ErrorBoundary>
    </div>
  );
}
