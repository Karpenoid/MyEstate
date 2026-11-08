import { FeatureEncoder, FeatureSource, StandardScaler } from "./features";
import {
  EstateRecord,
  FeatureSetId,
  Matrix,
  ModelDefinition,
  Regressor,
  Vector,
} from "../model/types";

/**
 * Full valuation pipeline: feature engineering → (scaling) → regressor on log(price).
 * The log target makes errors relative, which matches how prices are distributed.
 */
export class ValuationPipeline {
  readonly encoder: FeatureEncoder;
  private scaler: StandardScaler | null;
  private regressor: Regressor | null = null;

  constructor(
    readonly model: ModelDefinition,
    featureSet: FeatureSetId,
    private readonly seed: number,
  ) {
    this.encoder = new FeatureEncoder(featureSet);
    this.scaler = model.scale ? new StandardScaler() : null;
  }

  fit(records: EstateRecord[]) {
    const X = this.encoder.fitTransform(records);
    const y = records.map((r) => Math.log(r.price));

    this.regressor = this.model.create({ seed: this.seed, featureNames: this.encoder.names });
    this.regressor.fit(this.scaler ? this.scaler.fitTransform(X) : X, y);
    return this;
  }

  /** Raw (unscaled) feature matrix — used by the permutation importance analysis */
  encode(rows: FeatureSource[]): Matrix {
    return this.encoder.transform(rows);
  }

  predictEncoded(X: Matrix): Vector {
    if (!this.regressor) throw new Error("Pipeline is not fitted");
    const input = this.scaler ? this.scaler.transform(X) : X;
    return this.regressor.predict(input).map(Math.exp);
  }

  predict(rows: FeatureSource[]): Vector {
    return this.predictEncoded(this.encode(rows));
  }
}
