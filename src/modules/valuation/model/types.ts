/** Linear algebra primitives */
export type Vector = number[];
export type Matrix = number[][];

/** Domain */
export type Borough = "Manhattan" | "Brooklyn" | "Queens" | "Bronx" | "Staten Island";

export type HomeType =
  | "SINGLE_FAMILY"
  | "CONDO"
  | "MULTI_FAMILY"
  | "TOWNHOUSE"
  | "APARTMENT"
  | "OTHER";

export type DataSource = "mock" | "collected" | "client";

/** Cleaned, model-ready listing (one row of the dataset) */
export interface EstateRecord {
  id: string;
  price: number;
  livingArea?: number;
  beds?: number;
  baths?: number;
  lotArea?: number;
  taxAssessedValue?: number;
  latitude?: number;
  longitude?: number;
  homeType: HomeType;
  borough: Borough;
  street: string;
  city: string;
  zipcode?: string;
  source: DataSource;
}

export interface LoadedDataset {
  records: EstateRecord[];
  /** Raw listings rejected by validation (outside NYC, no price, rentals, duplicates) */
  rejected: number;
  /** Valid listings removed by Tukey's fences */
  outliers: number;
}

/** User input of the price estimator (no target, no id) */
export interface ValuationInput {
  livingArea: number;
  beds: number;
  baths: number;
  homeType: HomeType;
  borough: Borough;
  lotArea?: number;
  latitude?: number;
  longitude?: number;
  taxAssessedValue?: number;
}

/** Feature engineering */
export type FeatureSetId = "base" | "extended";

export interface FeatureDefinition {
  name: string;
  /** Features of one group are permuted together in the importance analysis */
  group: string;
}

/** Machine learning */
export interface Regressor {
  fit(X: Matrix, y: Vector): void;
  predict(X: Matrix): Vector;
}

export interface ModelContext {
  seed: number;
  featureNames: string[];
}

export type ModelId =
  | "baseline"
  | "linear"
  | "ridge"
  | "knn"
  | "decision-tree"
  | "random-forest"
  | "gradient-boosting";

export type ModelFamily = "baseline" | "linear" | "instance" | "tree" | "ensemble";

export interface ModelDefinition {
  id: ModelId;
  name: string;
  family: ModelFamily;
  description: string;
  hyperparameters: Record<string, string | number>;
  /** Whether features should be standardized before fit */
  scale: boolean;
  create: (ctx: ModelContext) => Regressor;
}

/** Evaluation */
export interface Metrics {
  mae: number;
  rmse: number;
  mape: number;
  mdape: number;
  r2: number;
  within10: number;
  within20: number;
}

export type MetricId = keyof Metrics;

export interface MetricSummary {
  mean: Metrics;
  std: Metrics;
}

export interface OutOfFoldPrediction {
  id: string;
  actual: number;
  predicted: number;
  borough: Borough;
  homeType: HomeType;
}

export interface CrossValidationResult {
  summary: MetricSummary;
  folds: Metrics[];
  predictions: OutOfFoldPrediction[];
  /** log(actual) - log(predicted) for every out-of-fold prediction */
  logResiduals: number[];
  fitTimeMs: number;
}

/** Research report */
export interface ModelScore {
  id: ModelId;
  name: string;
  family: ModelFamily;
  description: string;
  hyperparameters: Record<string, string | number>;
  metrics: MetricSummary;
  fitTimeMs: number;
}

export interface AblationResult {
  modelId: ModelId;
  modelName: string;
  base: Metrics;
  extended: Metrics;
}

export interface LearningCurvePoint {
  trainShare: number;
  trainSize: number;
  trainMape: number;
  testMape: number;
  testR2: number;
}

export interface FeatureImportance {
  group: string;
  /** Mean increase of MAPE (percentage points) after permuting the group */
  importance: number;
  std: number;
}

export interface DatasetSummary {
  size: number;
  rejected: number;
  outliers: number;
  sources: Record<DataSource, number>;
  boroughs: Partial<Record<Borough, number>>;
  homeTypes: Partial<Record<HomeType, number>>;
  price: { min: number; median: number; mean: number; max: number };
  pricePerSqft: { median: number };
  features: string[];
}

export interface ResearchConfig {
  folds: number;
  repeats: number;
  seed: number;
  featureSet: FeatureSetId;
}

export interface ResearchReport {
  dataset: DatasetSummary;
  config: ResearchConfig;
  models: ModelScore[];
  bestModelId: ModelId;
  ablation: AblationResult[];
  learningCurve: LearningCurvePoint[];
  importance: FeatureImportance[];
  predictions: OutOfFoldPrediction[];
  durationMs: number;
  generatedAt: string;
}

/** Hyperparameter tuning (grid search with k-fold cross-validation) */
export type HyperparameterValues = Record<string, number>;

export interface TuningCandidate {
  params: HyperparameterValues;
  mape: number;
  mapeStd: number;
  r2: number;
  fitTimeMs: number;
}

export interface ModelTuningResult {
  modelId: ModelId;
  modelName: string;
  /** Every evaluated combination, sorted by MAPE */
  candidates: TuningCandidate[];
  best: TuningCandidate;
  durationMs: number;
}

export interface TuningReport {
  folds: number;
  seed: number;
  datasetSize: number;
  models: ModelTuningResult[];
  durationMs: number;
  generatedAt: string;
}

/** Price estimator */
export interface Comparable {
  id: string;
  street: string;
  city: string;
  price: number;
  livingArea?: number;
  beds?: number;
  baths?: number;
  homeType: HomeType;
}

export interface ValuationResult {
  modelId: ModelId;
  modelName: string;
  price: number;
  /** 80% interval built from cross-validated residuals */
  low: number;
  high: number;
  pricePerSqft: number;
  cvMape: number;
  datasetSize: number;
  comparables: Comparable[];
}

/** District statistics */
export interface DistrictStats {
  borough: Borough;
  count: number;
  medianPrice: number;
  meanPrice: number;
  medianPricePerSqft: number;
  medianArea: number;
  /** Interquartile range of prices */
  priceQ1: number;
  priceQ3: number;
  medianBeds: number;
  medianBaths: number;
  /** Share of listings with a land lot, % */
  withLotShare: number;
  homeTypes: { type: HomeType; count: number }[];
  /** Cheapest and most expensive price per sqft in the borough */
  minPricePerSqft: number;
  maxPricePerSqft: number;
}
