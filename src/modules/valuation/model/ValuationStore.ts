import { create } from "zustand";

import { ApiError } from "@/shared/types/api-error";
import { ApiEstate } from "@/shared/types/types";

import { ModelId, ResearchReport, ValuationInput, ValuationResult } from "./types";
import { estimateValuation, runResearchRequest } from "../api/valuationApi";

const DEFAULT_INPUT: ValuationInput = {
  livingArea: 1200,
  beds: 3,
  baths: 2,
  homeType: "CONDO",
  borough: "Brooklyn",
};

const toMessage = (error: unknown) =>
  (error as ApiError)?.message ?? (error instanceof Error ? error.message : "Unknown error");

interface ValuationStore {
  input: ValuationInput;
  setInput: (patch: Partial<ValuationInput>) => void;
  modelId: ModelId | "auto";
  setModelId: (id: ModelId | "auto") => void;

  valuation: ValuationResult | null;
  isEstimating: boolean;
  estimateError: string | null;
  estimateAction: () => Promise<void>;

  report: ResearchReport | null;
  isResearching: boolean;
  researchError: string | null;
  researchAction: (estates?: ApiEstate[]) => Promise<void>;
}

export const useValuationStore = create<ValuationStore>((set, get) => ({
  input: DEFAULT_INPUT,
  setInput: (patch) => set({ input: { ...get().input, ...patch } }),
  modelId: "auto",
  setModelId: (id) => set({ modelId: id }),

  valuation: null,
  isEstimating: false,
  estimateError: null,
  estimateAction: async () => {
    const { input, modelId } = get();
    set({ isEstimating: true, estimateError: null });
    try {
      const valuation = await estimateValuation({
        input,
        modelId: modelId === "auto" ? undefined : modelId,
      });
      set({ valuation });
    } catch (error) {
      console.error("Valuation failed:", error);
      set({ estimateError: toMessage(error) });
    } finally {
      set({ isEstimating: false });
    }
  },

  report: null,
  isResearching: false,
  researchError: null,
  researchAction: async (estates) => {
    set({ isResearching: true, researchError: null });
    try {
      const report = await runResearchRequest({ estates });
      set({ report });
    } catch (error) {
      console.error("Research failed:", error);
      set({ researchError: toMessage(error) });
    } finally {
      set({ isResearching: false });
    }
  },
}));
