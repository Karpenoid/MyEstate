/** Server-only API of the valuation module — trains models, must not be imported by client code */
export { loadDataset } from "./data/loadDataset";
export { runResearch, MIN_DATASET_SIZE } from "./services/research";
export { runTuning } from "./services/tuning";
export { estimatePrice, getCityPricePerSqft, getDistrictStats } from "./services/valuation";
export { MODEL_IDS } from "./algorithms/registry";
