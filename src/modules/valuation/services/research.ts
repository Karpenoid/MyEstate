import { MODELS } from "../algorithms/registry";
import { BOROUGHS, HOME_TYPES, LEARNING_CURVE_SHARES } from "../config/constants";
import { getFeatureDefinitions } from "../lib/features";
import { mean, median } from "../lib/math";
import { crossValidate } from "../lib/validation";
import {
  AblationResult,
  DatasetSummary,
  EstateRecord,
  LearningCurvePoint,
  LoadedDataset,
  ModelScore,
  ResearchConfig,
  ResearchReport,
} from "../model/types";

export const MIN_DATASET_SIZE = 15;

const countBy = <K extends string>(
  records: EstateRecord[],
  key: (r: EstateRecord) => K,
  keys: K[],
) =>
  Object.fromEntries(
    keys
      .map((k) => [k, records.filter((r) => key(r) === k).length] as const)
      .filter(([, count]) => count > 0),
  ) as Partial<Record<K, number>>;

export const summarizeDataset = (
  { records, rejected, outliers }: LoadedDataset,
  config: ResearchConfig,
): DatasetSummary => {
  const prices = records.map((r) => r.price);
  const ppsf = records.filter((r) => r.livingArea).map((r) => r.price / (r.livingArea as number));

  return {
    size: records.length,
    rejected,
    outliers,
    sources: {
      mock: records.filter((r) => r.source === "mock").length,
      collected: records.filter((r) => r.source === "collected").length,
      client: records.filter((r) => r.source === "client").length,
    },
    boroughs: countBy(records, (r) => r.borough, BOROUGHS),
    homeTypes: countBy(records, (r) => r.homeType, HOME_TYPES),
    price: {
      min: Math.min(...prices),
      median: median(prices),
      mean: mean(prices),
      max: Math.max(...prices),
    },
    pricePerSqft: { median: median(ppsf) },
    features: getFeatureDefinitions(config.featureSet).map((d) => d.name),
  };
};

/**
 * Computational experiment of the thesis:
 *  1. comparison of 7 models with repeated k-fold cross-validation;
 *  2. permutation importance of feature groups for the best model;
 *  3. ablation — does the tax assessment feature improve the top models;
 *  4. learning curve — how the error depends on the training sample size.
 */
export const runResearch = (dataset: LoadedDataset, config: ResearchConfig): ResearchReport => {
  const { records } = dataset;
  if (records.length < MIN_DATASET_SIZE) {
    throw new Error(`At least ${MIN_DATASET_SIZE} listings are required, got ${records.length}`);
  }

  const started = performance.now();
  const cvOptions = { ...config };

  /** 1. Model comparison */
  const models: ModelScore[] = MODELS.map((model) => {
    const result = crossValidate(records, model, cvOptions);
    return {
      id: model.id,
      name: model.name,
      family: model.family,
      description: model.description,
      hyperparameters: model.hyperparameters,
      metrics: result.summary,
      fitTimeMs: result.fitTimeMs,
    };
  }).sort((a, b) => a.metrics.mean.mape - b.metrics.mean.mape);

  const best = MODELS.find((m) => m.id === models[0].id) ?? MODELS[0];

  /** 2. Feature importance + out-of-fold predictions of the best model */
  const bestRun = crossValidate(records, best, { ...cvOptions, withImportance: true });

  /** 3. Ablation of the extended feature set for the top ML models */
  const ablation: AblationResult[] = models
    .filter((m) => m.family !== "baseline")
    .slice(0, 3)
    .map((score) => {
      const model = MODELS.find((m) => m.id === score.id) ?? best;
      const extended = crossValidate(records, model, { ...cvOptions, featureSet: "extended" });
      return {
        modelId: score.id,
        modelName: score.name,
        base: score.metrics.mean,
        extended: extended.summary.mean,
      };
    });

  /** 4. Learning curve */
  const learningCurve: LearningCurvePoint[] = LEARNING_CURVE_SHARES.map((share) => {
    const result = crossValidate(records, best, { ...cvOptions, trainShare: share });
    const trainFoldSize = Math.round(records.length * (1 - 1 / config.folds));
    return {
      trainShare: share,
      trainSize: Math.max(5, Math.round(trainFoldSize * share)),
      trainMape: result.trainMetrics.mape,
      testMape: result.summary.mean.mape,
      testR2: result.summary.mean.r2,
    };
  });

  return {
    dataset: summarizeDataset(dataset, config),
    config,
    models,
    bestModelId: best.id,
    ablation,
    learningCurve,
    importance: bestRun.importance,
    predictions: bestRun.predictions,
    durationMs: performance.now() - started,
    generatedAt: new Date().toISOString(),
  };
};
