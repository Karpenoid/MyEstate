import { Coordinates } from "@/shared/types/types";

import { Borough, HomeType, MetricId, ResearchConfig } from "../model/types";

export const BOROUGHS: Borough[] = ["Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island"];

export const HOME_TYPES: HomeType[] = [
  "SINGLE_FAMILY",
  "CONDO",
  "MULTI_FAMILY",
  "TOWNHOUSE",
  "APARTMENT",
  "OTHER",
];

export const HOME_TYPE_LABELS: Record<HomeType, string> = {
  SINGLE_FAMILY: "Single family",
  CONDO: "Condo",
  MULTI_FAMILY: "Multi family",
  TOWNHOUSE: "Townhouse",
  APARTMENT: "Apartment",
  OTHER: "Other",
};

/** Approximate geographic centers, used to impute missing coordinates */
export const BOROUGH_CENTERS: Record<Borough, Coordinates> = {
  Manhattan: { latitude: 40.7831, longitude: -73.9712 },
  Brooklyn: { latitude: 40.6782, longitude: -73.9442 },
  Queens: { latitude: 40.7282, longitude: -73.7949 },
  Bronx: { latitude: 40.8448, longitude: -73.8648 },
  "Staten Island": { latitude: 40.5795, longitude: -74.1502 },
};

/** Midtown Manhattan — the main center of gravity of NYC prices */
export const CITY_CENTER: Coordinates = { latitude: 40.7549, longitude: -73.984 };

export const SQFT_PER_ACRE = 43560;

export const DEFAULT_RESEARCH_CONFIG: ResearchConfig = {
  folds: 5,
  repeats: 2,
  seed: 42,
  featureSet: "base",
};

export const LEARNING_CURVE_SHARES = [0.3, 0.5, 0.7, 0.85, 1];

/** Rows below this price are rentals / parking lots / data errors */
export const MIN_VALID_PRICE = 50_000;

export const METRIC_LABELS: Record<MetricId, string> = {
  mae: "MAE",
  rmse: "RMSE",
  mape: "MAPE",
  mdape: "MdAPE",
  r2: "R²",
  within10: "±10%",
  within20: "±20%",
};

/** Lower is better for error metrics, higher is better for the rest */
export const METRIC_DIRECTION: Record<MetricId, "lower" | "higher"> = {
  mae: "lower",
  rmse: "lower",
  mape: "lower",
  mdape: "lower",
  r2: "higher",
  within10: "higher",
  within20: "higher",
};
