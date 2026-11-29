import { KNearestNeighbors, LinearRegression } from "./classic";
import { GradientBoosting, RandomForest } from "./ensembles";
import { RegressionTree } from "./tree";
import { HyperparameterValues, ModelContext, ModelId, Regressor } from "../model/types";

/** Cartesian product of parameter value lists */
const grid = (space: Record<string, number[]>): HyperparameterValues[] =>
  Object.entries(space).reduce<HyperparameterValues[]>(
    (acc, [name, values]) => acc.flatMap((combo) => values.map((v) => ({ ...combo, [name]: v }))),
    [{}],
  );

export interface TuningSpace {
  modelId: ModelId;
  candidates: HyperparameterValues[];
  create: (params: HyperparameterValues, ctx: ModelContext) => Regressor;
}

/**
 * Search spaces of the grid search. Linear regression (λ → 0) and the baseline have no
 * hyperparameters worth tuning, so they are not listed.
 */
export const TUNING_SPACES: TuningSpace[] = [
  {
    modelId: "ridge",
    candidates: grid({ lambda: [0.01, 0.1, 1, 5, 10, 30, 100] }),
    create: (p) => new LinearRegression(p.lambda),
  },
  {
    modelId: "knn",
    candidates: grid({ k: [3, 5, 7, 10, 15, 20, 30] }),
    create: (p) => new KNearestNeighbors(p.k),
  },
  {
    modelId: "decision-tree",
    candidates: grid({ maxDepth: [3, 4, 5, 6, 8, 10], minSamplesLeaf: [1, 3, 5, 10] }),
    create: (p, { seed }) =>
      new RegressionTree({ maxDepth: p.maxDepth, minSamplesLeaf: p.minSamplesLeaf, seed }),
  },
  {
    modelId: "random-forest",
    candidates: grid({
      trees: [60, 120, 200],
      maxDepth: [8, 12, 16],
      featureShare: [0.2, 1 / 3, 0.5],
    }),
    create: (p, { seed }) =>
      new RandomForest({
        trees: p.trees,
        maxDepth: p.maxDepth,
        minSamplesLeaf: 2,
        featureShare: p.featureShare,
        seed,
      }),
  },
  {
    modelId: "gradient-boosting",
    candidates: grid({
      stages: [150, 300, 500],
      learningRate: [0.03, 0.05, 0.1],
      maxDepth: [2, 3, 4],
    }),
    create: (p, { seed }) =>
      new GradientBoosting({
        stages: p.stages,
        learningRate: p.learningRate,
        maxDepth: p.maxDepth,
        minSamplesLeaf: 3,
        subsample: 0.8,
        seed,
      }),
  },
];
