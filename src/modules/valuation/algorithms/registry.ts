import { KNearestNeighbors, LinearRegression, PricePerSqftBaseline } from "./classic";
import { GradientBoosting, RandomForest } from "./ensembles";
import { RegressionTree } from "./tree";
import { MODEL_NAMES } from "../config/models";
import { ModelDefinition, ModelId } from "../model/types";

/**
 * Every model predicts log(price). Hyperparameters were selected by grid search with 5-fold
 * cross-validation (seed 7, see algorithms/tuning.ts and /api/valuation/tuning).
 */
export const MODELS: ModelDefinition[] = [
  {
    id: "baseline",
    name: MODEL_NAMES.baseline,
    family: "baseline",
    description: "Median price per sqft of the borough multiplied by the living area",
    hyperparameters: { "min group size": 3 },
    scale: false,
    create: ({ featureNames }) => new PricePerSqftBaseline(featureNames),
  },
  {
    id: "linear",
    name: MODEL_NAMES.linear,
    family: "linear",
    description: "Ordinary least squares on standardized features (hedonic pricing model)",
    hyperparameters: { λ: "1e-6" },
    scale: true,
    create: () => new LinearRegression(1e-6),
  },
  {
    id: "ridge",
    name: MODEL_NAMES.ridge,
    family: "linear",
    description: "Linear model with L2 regularization — more stable on small samples",
    hyperparameters: { λ: 30 },
    scale: true,
    create: () => new LinearRegression(30),
  },
  {
    id: "knn",
    name: MODEL_NAMES.knn,
    family: "instance",
    description: "Distance-weighted average of the most similar listings",
    hyperparameters: { k: 7, weights: "1 / distance" },
    scale: true,
    create: () => new KNearestNeighbors(7),
  },
  {
    id: "decision-tree",
    name: MODEL_NAMES["decision-tree"],
    family: "tree",
    description: "Single regression tree with variance-reduction splits",
    hyperparameters: { "max depth": 10, "min leaf": 5 },
    scale: false,
    create: ({ seed }) => new RegressionTree({ maxDepth: 10, minSamplesLeaf: 5, seed }),
  },
  {
    id: "random-forest",
    name: MODEL_NAMES["random-forest"],
    family: "ensemble",
    description: "Bagging of 120 decorrelated trees on bootstrap samples",
    hyperparameters: { trees: 120, "max depth": 16, "min leaf": 2, "features per split": "1/3" },
    scale: false,
    create: ({ seed }) =>
      new RandomForest({ trees: 120, maxDepth: 16, minSamplesLeaf: 2, featureShare: 1 / 3, seed }),
  },
  {
    id: "gradient-boosting",
    name: MODEL_NAMES["gradient-boosting"],
    family: "ensemble",
    description: "Sequential ensemble of shallow trees fitted to residuals",
    hyperparameters: {
      stages: 500,
      "learning rate": 0.03,
      "max depth": 4,
      "min leaf": 3,
      subsample: 0.8,
    },
    scale: false,
    create: ({ seed }) =>
      new GradientBoosting({
        stages: 500,
        learningRate: 0.03,
        maxDepth: 4,
        minSamplesLeaf: 3,
        subsample: 0.8,
        seed,
      }),
  },
];

export const getModel = (id: ModelId) => {
  const model = MODELS.find((m) => m.id === id);
  if (!model) throw new Error(`Unknown model: ${id}`);
  return model;
};

export const MODEL_IDS = MODELS.map((m) => m.id);
