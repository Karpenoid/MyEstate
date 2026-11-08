import { apiFetch } from "@/shared/lib/fetchAPI";
import { ApiEstate } from "@/shared/types/types";

import {
  ModelId,
  ResearchConfig,
  ResearchReport,
  ValuationInput,
  ValuationResult,
} from "../model/types";

export interface EstimateRequest {
  input: ValuationInput;
  modelId?: ModelId;
  excludeId?: string;
}

export const estimateValuation = async (body: EstimateRequest): Promise<ValuationResult> => {
  const response = await apiFetch<{ valuation: ValuationResult }>("/api/valuation/estimate", {
    method: "POST",
    body,
  });

  return response.valuation;
};

export interface ResearchRequest extends Partial<Omit<ResearchConfig, "featureSet">> {
  estates?: ApiEstate[];
}

export const runResearchRequest = async (body: ResearchRequest): Promise<ResearchReport> => {
  const response = await apiFetch<{ report: ResearchReport }>("/api/valuation/research", {
    method: "POST",
    body,
  });

  return response.report;
};
