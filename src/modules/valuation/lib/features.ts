import { haversineKm, mean, median, std } from "./math";
import { BOROUGH_CENTERS, BOROUGHS, CITY_CENTER, HOME_TYPES } from "../config/constants";
import { EstateRecord, FeatureDefinition, FeatureSetId, Matrix, Vector } from "../model/types";

/** Anything that can be turned into a feature vector: a dataset row or the user's input */
export type FeatureSource = Pick<EstateRecord, "homeType" | "borough"> &
  Partial<
    Pick<
      EstateRecord,
      "livingArea" | "beds" | "baths" | "lotArea" | "latitude" | "longitude" | "taxAssessedValue"
    >
  >;

export const FEATURE_GROUPS = {
  livingArea: "Living area",
  beds: "Bedrooms",
  baths: "Bathrooms",
  lot: "Lot area",
  coordinates: "Coordinates",
  distance: "Distance to Midtown",
  borough: "Borough",
  homeType: "Home type",
  tax: "Tax assessment",
} as const;

export const getFeatureDefinitions = (featureSet: FeatureSetId): FeatureDefinition[] => {
  const definitions: FeatureDefinition[] = [
    { name: "log_living_area", group: FEATURE_GROUPS.livingArea },
    { name: "beds", group: FEATURE_GROUPS.beds },
    { name: "baths", group: FEATURE_GROUPS.baths },
    { name: "log_lot_area", group: FEATURE_GROUPS.lot },
    { name: "has_lot", group: FEATURE_GROUPS.lot },
    { name: "latitude", group: FEATURE_GROUPS.coordinates },
    { name: "longitude", group: FEATURE_GROUPS.coordinates },
    { name: "dist_center_km", group: FEATURE_GROUPS.distance },
    ...BOROUGHS.map((b) => ({ name: `borough_${b}`, group: FEATURE_GROUPS.borough })),
    ...HOME_TYPES.map((t) => ({ name: `type_${t}`, group: FEATURE_GROUPS.homeType })),
  ];

  if (featureSet === "extended") {
    definitions.push({ name: "log_tax_assessed", group: FEATURE_GROUPS.tax });
  }

  return definitions;
};

interface ImputationStats {
  livingArea: number;
  beds: number;
  baths: number;
  taxAssessedValue: number;
}

/**
 * Turns listings into a numeric matrix.
 * Imputation statistics are learned on the training part only (no data leakage).
 */
export class FeatureEncoder {
  readonly definitions: FeatureDefinition[];
  private stats: ImputationStats | null = null;

  constructor(readonly featureSet: FeatureSetId) {
    this.definitions = getFeatureDefinitions(featureSet);
  }

  get names() {
    return this.definitions.map((d) => d.name);
  }

  fit(rows: FeatureSource[]) {
    const known = (values: (number | undefined)[]) =>
      values.filter((v): v is number => v !== undefined);

    this.stats = {
      livingArea: median(known(rows.map((r) => r.livingArea))) || 1000,
      beds: median(known(rows.map((r) => r.beds))) || 2,
      baths: median(known(rows.map((r) => r.baths))) || 1,
      taxAssessedValue: median(known(rows.map((r) => r.taxAssessedValue))) || 100_000,
    };
    return this;
  }

  transform(rows: FeatureSource[]): Matrix {
    return rows.map((row) => this.transformRow(row));
  }

  fitTransform(rows: FeatureSource[]): Matrix {
    return this.fit(rows).transform(rows);
  }

  private transformRow(row: FeatureSource): Vector {
    if (!this.stats) throw new Error("FeatureEncoder must be fitted before transform");

    const center = BOROUGH_CENTERS[row.borough];
    const latitude = row.latitude ?? center.latitude;
    const longitude = row.longitude ?? center.longitude;
    const lotArea = row.lotArea ?? 0;

    const vector: Vector = [
      Math.log(row.livingArea ?? this.stats.livingArea),
      row.beds ?? this.stats.beds,
      row.baths ?? this.stats.baths,
      Math.log1p(lotArea),
      lotArea > 0 ? 1 : 0,
      latitude,
      longitude,
      haversineKm(latitude, longitude, CITY_CENTER.latitude, CITY_CENTER.longitude),
      ...BOROUGHS.map((b) => (row.borough === b ? 1 : 0)),
      ...HOME_TYPES.map((t) => (row.homeType === t ? 1 : 0)),
    ];

    if (this.featureSet === "extended") {
      vector.push(Math.log(row.taxAssessedValue ?? this.stats.taxAssessedValue));
    }

    return vector;
  }
}

/** Z-score standardization (fit on train, apply to train and test) */
export class StandardScaler {
  private means: Vector = [];
  private stds: Vector = [];

  fit(X: Matrix) {
    const width = X[0]?.length ?? 0;
    this.means = Array.from({ length: width }, (_, j) => mean(X.map((row) => row[j])));
    this.stds = Array.from({ length: width }, (_, j) => std(X.map((row) => row[j])) || 1);
    return this;
  }

  transform(X: Matrix): Matrix {
    return X.map((row) => row.map((value, j) => (value - this.means[j]) / this.stds[j]));
  }

  fitTransform(X: Matrix): Matrix {
    return this.fit(X).transform(X);
  }
}
