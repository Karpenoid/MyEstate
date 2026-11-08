import { NextResponse } from "next/server";

import { BOROUGHS, HOME_TYPES, ValuationInput } from "@/modules/valuation";
import type { EstimateRequest } from "@/modules/valuation/api/valuationApi";
import { estimatePrice, loadDataset, MODEL_IDS } from "@/modules/valuation/server";

const isPositive = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

const optionalPositive = (value: unknown) => (isPositive(value) ? value : undefined);

const optionalNumber = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

/** Validates untrusted JSON into a ValuationInput (or returns an error message) */
const parseInput = (raw: Partial<ValuationInput> | undefined): ValuationInput | string => {
  if (!raw) return "No input provided";
  if (!isPositive(raw.livingArea) || raw.livingArea > 50_000) return "Invalid living area";
  if (typeof raw.beds !== "number" || raw.beds < 0 || raw.beds > 30) return "Invalid beds";
  if (typeof raw.baths !== "number" || raw.baths < 0 || raw.baths > 30) return "Invalid baths";
  if (!raw.homeType || !HOME_TYPES.includes(raw.homeType)) return "Invalid home type";
  if (!raw.borough || !BOROUGHS.includes(raw.borough)) return "Invalid borough";

  return {
    livingArea: raw.livingArea,
    beds: raw.beds,
    baths: raw.baths,
    homeType: raw.homeType,
    borough: raw.borough,
    lotArea: optionalPositive(raw.lotArea),
    latitude: optionalNumber(raw.latitude),
    longitude: optionalNumber(raw.longitude),
  };
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as EstimateRequest;
    const input = parseInput(body?.input);

    if (typeof input === "string") {
      return NextResponse.json({ success: false, message: input }, { status: 400 });
    }

    const modelId = body.modelId && MODEL_IDS.includes(body.modelId) ? body.modelId : undefined;
    const valuation = estimatePrice(loadDataset().records, input, {
      modelId,
      excludeId: typeof body.excludeId === "string" ? body.excludeId : undefined,
    });

    return NextResponse.json({ success: true, valuation });
  } catch (error) {
    console.error("Valuation error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to estimate the price" },
      { status: 500 },
    );
  }
}
