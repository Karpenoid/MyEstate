import { ModelId } from "../model/types";

/** Display names shared by the server registry and the client UI */
export const MODEL_NAMES: Record<ModelId, string> = {
  baseline: "Price per sqft (baseline)",
  linear: "Linear regression",
  ridge: "Ridge regression",
  knn: "k-nearest neighbours",
  "decision-tree": "Decision tree (CART)",
  "random-forest": "Random forest",
  "gradient-boosting": "Gradient boosting",
};

export const MODEL_SUMMARIES = (Object.keys(MODEL_NAMES) as ModelId[]).map((id) => ({
  id,
  name: MODEL_NAMES[id],
}));
