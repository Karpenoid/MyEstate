import { binFeatures, RegressionTree } from "./tree";
import { createRandom, mean } from "../lib/math";
import { Matrix, Regressor, Vector } from "../model/types";

export interface RandomForestOptions {
  trees: number;
  maxDepth: number;
  minSamplesLeaf: number;
  /** Share of features tried at each split */
  featureShare: number;
  seed: number;
}

/** Bagging of decorrelated trees (Breiman, 2001) */
export class RandomForest implements Regressor {
  private forest: RegressionTree[] = [];

  constructor(private readonly options: RandomForestOptions) {}

  fit(X: Matrix, y: Vector) {
    const { trees, maxDepth, minSamplesLeaf, featureShare, seed } = this.options;
    const random = createRandom(seed);
    const data = binFeatures(X);
    const n = y.length;
    const maxFeatures = Math.max(1, Math.round((X[0]?.length ?? 1) * featureShare));

    this.forest = Array.from({ length: trees }, (_, t) => {
      const bootstrap = Array.from({ length: n }, () => Math.floor(random() * n));
      const tree = new RegressionTree({
        maxDepth,
        minSamplesLeaf,
        maxFeatures,
        seed: seed + t + 1,
      });
      tree.fitBinned(data, y, bootstrap);
      return tree;
    });
  }

  predict(X: Matrix): Vector {
    return X.map((row) => mean(this.forest.map((tree) => tree.predictRow(row))));
  }
}

export interface GradientBoostingOptions {
  stages: number;
  learningRate: number;
  maxDepth: number;
  minSamplesLeaf: number;
  /** Share of rows used to fit every stage (stochastic gradient boosting, Friedman 2002) */
  subsample: number;
  seed: number;
}

/** Gradient boosting with squared loss — each tree fits the residuals of the ensemble */
export class GradientBoosting implements Regressor {
  private initial = 0;
  private stages: RegressionTree[] = [];

  constructor(private readonly options: GradientBoostingOptions) {}

  fit(X: Matrix, y: Vector) {
    const { stages, learningRate, maxDepth, minSamplesLeaf, subsample, seed } = this.options;
    const random = createRandom(seed);
    const data = binFeatures(X);
    const n = y.length;

    this.initial = mean(y);
    const current = new Array<number>(n).fill(this.initial);
    this.stages = [];

    for (let s = 0; s < stages; s++) {
      const residuals = y.map((value, i) => value - current[i]);
      const sample = Array.from({ length: n }, (_, i) => i).filter(() => random() < subsample);
      if (sample.length < 2 * minSamplesLeaf) continue;

      const tree = new RegressionTree({ maxDepth, minSamplesLeaf, seed: seed + s + 1 });
      tree.fitBinned(data, residuals, sample);
      this.stages.push(tree);

      for (let i = 0; i < n; i++) current[i] += learningRate * tree.predictRow(X[i]);
    }
  }

  predict(X: Matrix): Vector {
    const { learningRate } = this.options;
    return X.map(
      (row) =>
        this.initial +
        learningRate * this.stages.reduce((acc, tree) => acc + tree.predictRow(row), 0),
    );
  }
}
