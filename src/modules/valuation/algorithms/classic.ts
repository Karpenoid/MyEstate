import { dot, mean, median, solveLinearSystem, squaredDistance } from "../lib/math";
import { Matrix, Regressor, Vector } from "../model/types";

/**
 * Naive market approach used by appraisers: median price per sqft in the borough × area.
 * Works on raw (unscaled) features and serves as the lower bound every ML model must beat.
 */
export class PricePerSqftBaseline implements Regressor {
  private offsets = new Map<number, number>();
  private globalOffset = 0;
  private readonly areaIndex: number;
  private readonly districtIndices: number[];

  constructor(featureNames: string[]) {
    this.areaIndex = featureNames.indexOf("log_living_area");
    this.districtIndices = featureNames
      .map((name, j) => (name.startsWith("borough_") ? j : -1))
      .filter((j) => j >= 0);
  }

  private district(row: Vector) {
    return this.districtIndices.find((j) => row[j] === 1) ?? -1;
  }

  /** y is log(price), so log(price / sqft) = y - log(area) */
  fit(X: Matrix, y: Vector) {
    const logPpsf = y.map((value, i) => value - X[i][this.areaIndex]);
    this.globalOffset = median(logPpsf);

    const groups = new Map<number, number[]>();
    X.forEach((row, i) => {
      const key = this.district(row);
      groups.set(key, [...(groups.get(key) ?? []), logPpsf[i]]);
    });

    this.offsets = new Map(
      [...groups.entries()].map(([key, values]) => [
        key,
        values.length >= 3 ? median(values) : this.globalOffset,
      ]),
    );
  }

  predict(X: Matrix): Vector {
    return X.map(
      (row) => row[this.areaIndex] + (this.offsets.get(this.district(row)) ?? this.globalOffset),
    );
  }
}

/**
 * Linear regression with L2 penalty, closed-form solution of (XᵀX + λI)·w = Xᵀy.
 * λ → 0 gives ordinary least squares. The intercept is not penalized (data is centered).
 */
export class LinearRegression implements Regressor {
  private weights: Vector = [];
  private intercept = 0;
  private featureMeans: Vector = [];

  constructor(private readonly lambda: number) {}

  fit(X: Matrix, y: Vector) {
    const width = X[0]?.length ?? 0;
    this.featureMeans = Array.from({ length: width }, (_, j) => mean(X.map((row) => row[j])));
    this.intercept = mean(y);

    const Xc = X.map((row) => row.map((value, j) => value - this.featureMeans[j]));
    const yc = y.map((value) => value - this.intercept);

    const XtX = Array.from({ length: width }, (_, a) =>
      Array.from({ length: width }, (_, b) => {
        let acc = 0;
        for (const row of Xc) acc += row[a] * row[b];
        return acc + (a === b ? this.lambda : 0);
      }),
    );
    const Xty = Array.from({ length: width }, (_, a) => {
      let acc = 0;
      Xc.forEach((row, i) => (acc += row[a] * yc[i]));
      return acc;
    });

    this.weights = solveLinearSystem(XtX, Xty);
  }

  predict(X: Matrix): Vector {
    return X.map(
      (row) =>
        this.intercept +
        dot(
          this.weights,
          row.map((value, j) => value - this.featureMeans[j]),
        ),
    );
  }

  get coefficients() {
    return this.weights;
  }
}

/** k nearest neighbours with inverse-distance weighting (comparable sales approach) */
export class KNearestNeighbors implements Regressor {
  private X: Matrix = [];
  private y: Vector = [];

  constructor(private readonly k: number) {}

  fit(X: Matrix, y: Vector) {
    this.X = X;
    this.y = y;
  }

  /** Indices of the k closest training rows, nearest first */
  neighbors(row: Vector, k = this.k) {
    return this.X.map((train, i) => ({ i, distance: Math.sqrt(squaredDistance(train, row)) }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, k);
  }

  predict(X: Matrix): Vector {
    return X.map((row) => {
      const nearest = this.neighbors(row);
      const weights = nearest.map(({ distance }) => 1 / (distance + 1e-6));
      const total = weights.reduce((acc, w) => acc + w, 0);
      return nearest.reduce((acc, { i }, n) => acc + (weights[n] / total) * this.y[i], 0);
    });
  }
}
