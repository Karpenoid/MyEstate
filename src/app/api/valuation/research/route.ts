import { NextResponse } from "next/server";

import { DEFAULT_RESEARCH_CONFIG } from "@/modules/valuation";
import type { ResearchRequest } from "@/modules/valuation/api/valuationApi";
import { loadDataset, MIN_DATASET_SIZE, runResearch } from "@/modules/valuation/server";

const clamp = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value)))
    : fallback;

export async function POST(request: Request) {
  try {
    const body = ((await request.json().catch(() => ({}))) ?? {}) as ResearchRequest;
    const dataset = loadDataset(Array.isArray(body.estates) ? body.estates : []);
    const size = dataset.records.length;

    if (size < MIN_DATASET_SIZE) {
      return NextResponse.json(
        {
          success: false,
          message: `Not enough listings for the experiment: ${size} < ${MIN_DATASET_SIZE}`,
        },
        { status: 422 },
      );
    }

    const report = runResearch(dataset, {
      folds: clamp(body.folds, 3, 10, DEFAULT_RESEARCH_CONFIG.folds),
      repeats: clamp(body.repeats, 1, 5, DEFAULT_RESEARCH_CONFIG.repeats),
      seed: clamp(body.seed, 0, 1_000_000, DEFAULT_RESEARCH_CONFIG.seed),
      featureSet: "base",
    });

    return NextResponse.json({ success: true, report });
  } catch (error) {
    console.error("Valuation research error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to run the ML experiment" },
      { status: 500 },
    );
  }
}
