import { create } from "zustand";

import { fetchEstates } from "@/app/api/getEstates";
import { ApiEstate, MarketAnalysis, NYInfoType } from "@/shared/types/types";

interface EstateStore {
  estates: ApiEstate[];
  isLoading: boolean;
  /** Last loaded page — survives client-side navigation together with `estates` */
  page: number;
  fetchEstatesAction: ({ page }: { page: number }) => Promise<void>;

  searchQuery: string;
  setSearchQuery: (query: string) => void;

  minPrice: string;
  setMinPrice: (val: string) => void;
  maxPrice: string;
  setMaxPrice: (val: string) => void;

  minArea: string;
  setMinArea: (val: string) => void;
  maxArea: string;
  setMaxArea: (val: string) => void;

  selectedEstateId: string | null;

  isModalOpen: boolean;
  openModal: (id: string) => void;
  closeModal: () => void;

  isAiModalOpen: boolean;
  aiWindow: () => void;
  closeAIWindow: () => void;

  isGemChatOpen: boolean;
  gemWindow: () => void;
  closeGemChat: () => void;

  marketAnalysis: MarketAnalysis | null;
  isAnalyzing: boolean;
  setMarketAnalysis: (data: MarketAnalysis) => void;
  setIsAnalyzing: (val: boolean) => void;

  nyAnalysis: NYInfoType | null;
  setNyAnalysis: (data: NYInfoType | null) => void;
}

export const useEstateStore = create<EstateStore>((set, get) => ({
  estates: [],
  isLoading: true,
  page: 0,

  searchQuery: "",
  setSearchQuery: (query) => set({ searchQuery: query }),

  minPrice: "",
  setMinPrice: (val) => set({ minPrice: val }),
  maxPrice: "",
  setMaxPrice: (val) => set({ maxPrice: val }),

  minArea: "",
  setMinArea: (val) => set({ minArea: val }),
  maxArea: "",
  setMaxArea: (val) => set({ maxArea: val }),

  selectedEstateId: null,

  isModalOpen: false,
  openModal: (id) =>
    set({
      isModalOpen: true,
      selectedEstateId: id,
    }),

  closeModal: () => {
    set({ isModalOpen: false });
    setTimeout(() => {
      set({ selectedEstateId: null });
    }, 400);
  },

  isAiModalOpen: false,
  aiWindow: () => set({ isAiModalOpen: true }),
  closeAIWindow: () => set({ isAiModalOpen: false }),

  isGemChatOpen: false,
  gemWindow: () => set({ isGemChatOpen: true }),
  closeGemChat: () => set({ isGemChatOpen: false }),

  marketAnalysis: null,
  isAnalyzing: false,
  setMarketAnalysis: (data) => set({ marketAnalysis: data }),
  setIsAnalyzing: (val) => set({ isAnalyzing: val }),

  nyAnalysis: null,
  setNyAnalysis: (data) => set({ nyAnalysis: data }),

  fetchEstatesAction: async ({ page }) => {
    /** The page is already in the store (e.g. user navigated back to the main page) */
    if (page <= get().page) {
      set({ isLoading: false });
      return;
    }

    set({ isLoading: true, page });
    try {
      const data = await fetchEstates({ page });
      const results: ApiEstate[] = Array.isArray(data) ? data : data?.results || [];

      /** Merge by id: the API (or mock fallback) can return listings that are already loaded */
      const known = new Set(get().estates.map((e) => e.id));
      const fresh = results.filter((e) => !known.has(e.id));
      set({ estates: [...get().estates, ...fresh] });
    } catch (error) {
      set({ page: page - 1 });
      console.error("Failed to load data in store:", error);
    } finally {
      set({ isLoading: false });
    }
  },
}));
