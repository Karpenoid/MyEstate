import { NextResponse } from "next/server";

import { loadDataset, MIN_DATASET_SIZE, runTuning } from "@/modules/valuation/server";

/** Grid search of hyperparameters — a long-running research endpoint (about a minute) */
export const maxDuration = 300;

export async function POST() {
  try {
    const { records } = loadDataset();

    if (records.length < MIN_DATASET_SIZE) {
      return NextResponse.json(
        { success: false, message: `Not enough listings: ${records.length} < ${MIN_DATASET_SIZE}` },
        { status: 422 },
      );
    }

    return NextResponse.json({ success: true, report: runTuning(records) });
  } catch (error) {
    console.error("Hyperparameter tuning error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to run hyperparameter tuning" },
      { status: 500 },
    );
  }
}
