import { createRandom, Random, shuffle } from "../lib/math";
import { Matrix, Regressor, Vector } from "../model/types";

/**
 * Histogram-based CART regression tree.
 * Features are discretized into ≤ maxBins quantile bins once, which makes split search
 * O(n + bins) per feature instead of O(n log n) — the same trick LightGBM uses.
 */
export interface BinnedData {
  /** cuts[j][b] — upper bound of bin b of feature j (value <= cut goes to the left) */
  cuts: number[][];
  /** bins[j][i] — bin index of row i in feature j (column-major for cache locality) */
  bins: Uint8Array[];
}

const findBin = (cuts: number[], value: number) => {
  let low = 0;
  let high = cuts.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (value <= cuts[middle]) high = middle;
    else low = middle + 1;
  }
  return low;
};

export const binFeatures = (X: Matrix, maxBins = 32): BinnedData => {
  const width = X[0]?.length ?? 0;
  const cuts: number[][] = [];
  const bins: Uint8Array[] = [];

  for (let j = 0; j < width; j++) {
    const values = X.map((row) => row[j]);
    const unique = [...new Set(values)].sort((a, b) => a - b);
    let featureCuts: number[];

    if (unique.length <= maxBins) {
      featureCuts = unique.slice(0, -1).map((v, k) => (v + unique[k + 1]) / 2);
    } else {
      const sorted = [...values].sort((a, b) => a - b);
      const quantiles = Array.from(
        { length: maxBins - 1 },
        (_, k) => sorted[Math.floor(((k + 1) / maxBins) * (sorted.length - 1))],
      );
      featureCuts = [...new Set(quantiles)];
    }

    cuts.push(featureCuts);
    bins.push(Uint8Array.from(values, (v) => findBin(featureCuts, v)));
  }

  return { cuts, bins };
};

export interface TreeOptions {
  maxDepth: number;
  minSamplesLeaf: number;
  /** How many random features are tried at every split (undefined — all of them) */
  maxFeatures?: number;
  seed?: number;
}

const LEAF = -1;

export class RegressionTree implements Regressor {
  private feature: number[] = [];
  private threshold: number[] = [];
  private left: number[] = [];
  private right: number[] = [];
  private value: number[] = [];
  private random: Random;

  constructor(private readonly options: TreeOptions) {
    this.random = createRandom(options.seed ?? 1);
  }

  fit(X: Matrix, y: Vector) {
    this.fitBinned(
      binFeatures(X),
      y,
      y.map((_, i) => i),
    );
  }

  /** Trains on a subset of rows (indices may repeat — bootstrap samples) */
  fitBinned(data: BinnedData, y: Vector, indices: number[]) {
    this.feature = [];
    this.threshold = [];
    this.left = [];
    this.right = [];
    this.value = [];
    this.build(data, y, indices, 0);
  }

  predict(X: Matrix): Vector {
    return X.map((row) => this.predictRow(row));
  }

  predictRow(row: Vector) {
    let node = 0;
    while (this.feature[node] !== LEAF) {
      node = row[this.feature[node]] <= this.threshold[node] ? this.left[node] : this.right[node];
    }
    return this.value[node];
  }

  private createNode(value: number) {
    this.feature.push(LEAF);
    this.threshold.push(0);
    this.left.push(LEAF);
    this.right.push(LEAF);
    this.value.push(value);
    return this.value.length - 1;
  }

  private build(data: BinnedData, y: Vector, indices: number[], depth: number): number {
    const { maxDepth, minSamplesLeaf, maxFeatures } = this.options;

    let total = 0;
    for (const i of indices) total += y[i];
    const n = indices.length;
    const node = this.createNode(total / n);

    if (depth >= maxDepth || n < 2 * minSamplesLeaf) return node;

    const featureCount = data.bins.length;
    const allFeatures = Array.from({ length: featureCount }, (_, j) => j);
    const candidates =
      maxFeatures && maxFeatures < featureCount
        ? shuffle(allFeatures, this.random).slice(0, maxFeatures)
        : allFeatures;

    const parentScore = (total * total) / n;
    let bestGain = 1e-12;
    let bestFeature = LEAF;
    let bestBin = 0;

    for (const j of candidates) {
      const binCount = data.cuts[j].length + 1;
      if (binCount < 2) continue;

      const counts = new Float64Array(binCount);
      const sums = new Float64Array(binCount);
      const column = data.bins[j];
      for (const i of indices) {
        counts[column[i]] += 1;
        sums[column[i]] += y[i];
      }

      let leftCount = 0;
      let leftSum = 0;
      for (let b = 0; b < binCount - 1; b++) {
        leftCount += counts[b];
        leftSum += sums[b];
        const rightCount = n - leftCount;
        if (leftCount < minSamplesLeaf) continue;
        if (rightCount < minSamplesLeaf) break;

        const rightSum = total - leftSum;
        const gain =
          (leftSum * leftSum) / leftCount + (rightSum * rightSum) / rightCount - parentScore;
        if (gain > bestGain) {
          bestGain = gain;
          bestFeature = j;
          bestBin = b;
        }
      }
    }

    if (bestFeature === LEAF) return node;

    const column = data.bins[bestFeature];
    const leftIndices = indices.filter((i) => column[i] <= bestBin);
    const rightIndices = indices.filter((i) => column[i] > bestBin);

    this.feature[node] = bestFeature;
    this.threshold[node] = data.cuts[bestFeature][bestBin];
    this.left[node] = this.build(data, y, leftIndices, depth + 1);
    this.right[node] = this.build(data, y, rightIndices, depth + 1);

    return node;
  }
}
