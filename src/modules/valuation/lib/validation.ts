import { createRandom, mean, pick, shuffle, std } from "./math";
import { computeMetrics, summarizeMetrics } from "./metrics";
import { ValuationPipeline } from "./pipeline";
import {
  CrossValidationResult,
  EstateRecord,
  FeatureImportance,
  FeatureSetId,
  Metrics,
  ModelDefinition,
  OutOfFoldPrediction,
} from "../model/types";

export interface Fold {
  train: number[];
  test: number[];
}

/** Repeated k-fold split; every repeat uses its own shuffle */
export const kFold = (size: number, folds: number, seed: number): Fold[] => {
  const indices = shuffle(
    Array.from({ length: size }, (_, i) => i),
    createRandom(seed),
  );
  const k = Math.min(folds, size);

  return Array.from({ length: k }, (_, f) => {
    const test = indices.filter((_, position) => position % k === f);
    const train = indices.filter((_, position) => position % k !== f);
    return { train, test };
  });
};

export interface CrossValidationOptions {
  folds: number;
  repeats: number;
  seed: number;
  featureSet: FeatureSetId;
  /** Share of each training fold actually used (learning curve) */
  trainShare?: number;
  /** Compute permutation importance of feature groups on test folds */
  withImportance?: boolean;
}

export interface ExtendedCrossValidationResult extends CrossValidationResult {
  trainMetrics: Metrics;
  importance: FeatureImportance[];
}

/**
 * Permutation importance (Breiman, 2001): how much the test MAPE grows when the values
 * of one feature group are shuffled between rows, breaking its link with the price.
 */
const permutationImportance = (
  pipeline: ValuationPipeline,
  test: EstateRecord[],
  baseMape: number,
  seed: number,
) => {
  const X = pipeline.encode(test);
  const actual = test.map((r) => r.price);
  const random = createRandom(seed);
  const groups = [...new Set(pipeline.encoder.definitions.map((d) => d.group))];

  return groups.map((group) => {
    const columns = pipeline.encoder.definitions
      .map((d, j) => (d.group === group ? j : -1))
      .filter((j) => j >= 0);
    const order = shuffle(
      X.map((_, i) => i),
      random,
    );
    const permuted = X.map((row, i) => {
      const copy = [...row];
      columns.forEach((j) => (copy[j] = X[order[i]][j]));
      return copy;
    });
    const mape = computeMetrics(actual, pipeline.predictEncoded(permuted)).mape;
    return { group, delta: mape - baseMape };
  });
};

export const crossValidate = (
  records: EstateRecord[],
  model: ModelDefinition,
  options: CrossValidationOptions,
): ExtendedCrossValidationResult => {
  const { folds, repeats, seed, featureSet, trainShare = 1, withImportance = false } = options;

  const foldMetrics: Metrics[] = [];
  const trainMetrics: Metrics[] = [];
  const predictions: OutOfFoldPrediction[] = [];
  const logResiduals: number[] = [];
  const importanceSamples = new Map<string, number[]>();
  let fitTimeMs = 0;

  for (let repeat = 0; repeat < repeats; repeat++) {
    const splits = kFold(records.length, folds, seed + repeat * 1000);

    splits.forEach(({ train, test }, f) => {
      const trainSize = Math.max(5, Math.round(train.length * trainShare));
      const trainRecords = pick(records, train.slice(0, trainSize));
      const testRecords = pick(records, test);

      const started = performance.now();
      const pipeline = new ValuationPipeline(model, featureSet, seed + f).fit(trainRecords);
      fitTimeMs += performance.now() - started;

      const predicted = pipeline.predict(testRecords);
      const actual = testRecords.map((r) => r.price);
      const metrics = computeMetrics(actual, predicted);
      foldMetrics.push(metrics);
      trainMetrics.push(
        computeMetrics(
          trainRecords.map((r) => r.price),
          pipeline.predict(trainRecords),
        ),
      );

      testRecords.forEach((record, i) => {
        logResiduals.push(Math.log(record.price) - Math.log(predicted[i]));
        if (repeat === 0) {
          predictions.push({
            id: record.id,
            actual: record.price,
            predicted: predicted[i],
            borough: record.borough,
            homeType: record.homeType,
          });
        }
      });

      if (withImportance) {
        permutationImportance(pipeline, testRecords, metrics.mape, seed + f).forEach(
          ({ group, delta }) =>
            importanceSamples.set(group, [...(importanceSamples.get(group) ?? []), delta]),
        );
      }
    });
  }

  const importance = [...importanceSamples.entries()]
    .map(([group, deltas]) => ({ group, importance: mean(deltas), std: std(deltas) }))
    .sort((a, b) => b.importance - a.importance);

  return {
    summary: summarizeMetrics(foldMetrics),
    folds: foldMetrics,
    predictions,
    logResiduals,
    fitTimeMs: fitTimeMs / foldMetrics.length,
    trainMetrics: summarizeMetrics(trainMetrics).mean,
    importance,
  };
};
