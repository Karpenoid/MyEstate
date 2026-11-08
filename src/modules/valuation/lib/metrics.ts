import { mean, median, std } from "./math";
import { Metrics, MetricSummary, Vector } from "../model/types";

/** Regression quality metrics computed on the original price scale (USD) */
export const computeMetrics = (actual: Vector, predicted: Vector): Metrics => {
  const errors = actual.map((value, i) => predicted[i] - value);
  const absolutePercent = actual.map((value, i) => Math.abs(errors[i]) / value);
  const actualMean = mean(actual);
  const totalSquares = actual.reduce((acc, value) => acc + (value - actualMean) ** 2, 0);
  const residualSquares = errors.reduce((acc, e) => acc + e * e, 0);

  return {
    mae: mean(errors.map(Math.abs)),
    rmse: Math.sqrt(residualSquares / actual.length),
    mape: mean(absolutePercent) * 100,
    mdape: median(absolutePercent) * 100,
    r2: totalSquares > 0 ? 1 - residualSquares / totalSquares : 0,
    within10: (absolutePercent.filter((p) => p <= 0.1).length / actual.length) * 100,
    within20: (absolutePercent.filter((p) => p <= 0.2).length / actual.length) * 100,
  };
};

export const summarizeMetrics = (folds: Metrics[]): MetricSummary => {
  const keys = Object.keys(folds[0]) as (keyof Metrics)[];
  const aggregate = (fn: (values: number[]) => number) =>
    Object.fromEntries(
      keys.map((key) => [key, fn(folds.map((f) => f[key]))]),
    ) as unknown as Metrics;

  return { mean: aggregate(mean), std: aggregate(std) };
};
