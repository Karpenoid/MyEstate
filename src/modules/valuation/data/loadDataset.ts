import mockData from "@/app/api/mockEstate.json";
import { ApiEstate } from "@/shared/types/types";

import collectedData from "./collected.json";
import { buildDataset, removeOutliers } from "../lib/dataset";
import { LoadedDataset } from "../model/types";

/**
 * Dataset = bundled Zillow snapshot + listings collected by `npm run collect-dataset`
 * + (optionally) listings the user has already loaded in the browser.
 */
export const loadDataset = (clientEstates: ApiEstate[] = []): LoadedDataset => {
  const sources = [
    { estates: (mockData as unknown as { results: ApiEstate[] }).results, source: "mock" as const },
    { estates: collectedData as unknown as ApiEstate[], source: "collected" as const },
    { estates: clientEstates, source: "client" as const },
  ];
  const rawCount = sources.reduce((acc, s) => acc + s.estates.length, 0);
  const valid = buildDataset(sources);
  const { records, removed } = removeOutliers(valid);

  return { records, rejected: rawCount - valid.length, outliers: removed };
};
