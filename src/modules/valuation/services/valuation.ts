import { getModel, MODELS } from "../algorithms/registry";
import { BOROUGHS, DEFAULT_RESEARCH_CONFIG, HOME_TYPES } from "../config/constants";
import { FeatureEncoder, StandardScaler } from "../lib/features";
import { mean, median, quantile, squaredDistance } from "../lib/math";
import { ValuationPipeline } from "../lib/pipeline";
import { crossValidate } from "../lib/validation";
import {
  Comparable,
  DistrictStats,
  EstateRecord,
  ModelId,
  ValuationInput,
  ValuationResult,
} from "../model/types";

interface CalibratedModel {
  modelId: ModelId;
  pipeline: ValuationPipeline;
  /** 10% / 90% quantiles of cross-validated log residuals → 80% prediction interval */
  residualLow: number;
  residualHigh: number;
  cvMape: number;
}

/** In-memory cache: training ensembles on every request would be wasteful */
const calibratedCache = new Map<string, CalibratedModel>();
const bestModelCache = new Map<string, ModelId>();
/** Cross-validation results reused between model selection and interval calibration */
const validationCache = new Map<string, ReturnType<typeof crossValidate>>();

const validate = (records: EstateRecord[], modelId: ModelId, signature: string) => {
  const key = `${modelId}|${signature}`;
  const cached = validationCache.get(key);
  if (cached) return cached;
  const result = crossValidate(records, getModel(modelId), cvOptions);
  validationCache.set(key, result);
  return result;
};

const datasetSignature = (records: EstateRecord[]) => {
  let hash = 5381;
  for (const { id, price } of records) {
    for (const char of `${id}:${price};`) hash = ((hash << 5) + hash + char.charCodeAt(0)) | 0;
  }
  return `${records.length}-${hash >>> 0}`;
};

const cvOptions = { ...DEFAULT_RESEARCH_CONFIG, repeats: 1 };

/** Picks the model with the lowest cross-validated MAPE on the current dataset */
export const selectBestModel = (records: EstateRecord[]): ModelId => {
  const key = datasetSignature(records);
  const cached = bestModelCache.get(key);
  if (cached) return cached;

  const ranking = MODELS.map((model) => ({
    id: model.id,
    mape: validate(records, model.id, key).summary.mean.mape,
  })).sort((a, b) => a.mape - b.mape);

  bestModelCache.set(key, ranking[0].id);
  return ranking[0].id;
};

const getCalibratedModel = (records: EstateRecord[], modelId: ModelId): CalibratedModel => {
  const signature = datasetSignature(records);
  const key = `${modelId}|${signature}`;
  const cached = calibratedCache.get(key);
  if (cached) return cached;

  const model = getModel(modelId);
  const validation = validate(records, modelId, signature);
  const calibrated: CalibratedModel = {
    modelId,
    pipeline: new ValuationPipeline(model, "base", cvOptions.seed).fit(records),
    residualLow: quantile(validation.logResiduals, 0.1),
    residualHigh: quantile(validation.logResiduals, 0.9),
    cvMape: validation.summary.mean.mape,
  };

  calibratedCache.set(key, calibrated);
  return calibrated;
};

/** The most similar listings in the standardized feature space */
const findComparables = (
  records: EstateRecord[],
  input: ValuationInput,
  count = 5,
): Comparable[] => {
  const encoder = new FeatureEncoder("base");
  const scaler = new StandardScaler();
  const X = scaler.fitTransform(encoder.fitTransform(records));
  const [target] = scaler.transform(encoder.transform([input]));

  return X.map((row, i) => ({ record: records[i], distance: squaredDistance(row, target) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, count)
    .map(({ record }) => ({
      id: record.id,
      street: record.street,
      city: record.city,
      price: record.price,
      livingArea: record.livingArea,
      beds: record.beds,
      baths: record.baths,
      homeType: record.homeType,
    }));
};

export interface EstimateOptions {
  modelId?: ModelId;
  /** Listing that must not be part of the training data (valuing an existing listing) */
  excludeId?: string;
}

export const estimatePrice = (
  records: EstateRecord[],
  input: ValuationInput,
  { modelId, excludeId }: EstimateOptions = {},
): ValuationResult => {
  const selectedId = modelId ?? selectBestModel(records);
  const calibrated = getCalibratedModel(records, selectedId);
  const training = excludeId ? records.filter((r) => r.id !== excludeId) : records;

  const pipeline =
    training.length === records.length
      ? calibrated.pipeline
      : new ValuationPipeline(getModel(selectedId), "base", cvOptions.seed).fit(training);

  const [price] = pipeline.predict([input]);

  return {
    modelId: selectedId,
    modelName: getModel(selectedId).name,
    price,
    low: price * Math.exp(calibrated.residualLow),
    high: price * Math.exp(calibrated.residualHigh),
    pricePerSqft: price / input.livingArea,
    cvMape: calibrated.cvMape,
    datasetSize: training.length,
    comparables: findComparables(training, input),
  };
};

export const getCityPricePerSqft = (records: EstateRecord[]) =>
  median(records.filter((r) => r.livingArea).map((r) => r.price / (r.livingArea as number)));

export const getDistrictStats = (records: EstateRecord[]): DistrictStats[] =>
  BOROUGHS.map((borough) => {
    const rows = records.filter((r) => r.borough === borough);
    const withArea = rows.filter((r) => r.livingArea);
    const prices = rows.map((r) => r.price);
    const ppsf = withArea.map((r) => r.price / (r.livingArea as number));
    const known = (values: (number | undefined)[]) =>
      values.filter((v): v is number => v !== undefined);

    return {
      borough,
      count: rows.length,
      medianPrice: median(prices),
      meanPrice: mean(prices),
      priceQ1: quantile(prices, 0.25),
      priceQ3: quantile(prices, 0.75),
      medianPricePerSqft: median(ppsf),
      minPricePerSqft: ppsf.length ? Math.min(...ppsf) : 0,
      maxPricePerSqft: ppsf.length ? Math.max(...ppsf) : 0,
      medianArea: median(withArea.map((r) => r.livingArea as number)),
      medianBeds: median(known(rows.map((r) => r.beds))),
      medianBaths: median(known(rows.map((r) => r.baths))),
      withLotShare: rows.length ? (rows.filter((r) => r.lotArea).length / rows.length) * 100 : 0,
      homeTypes: HOME_TYPES.map((type) => ({
        type,
        count: rows.filter((r) => r.homeType === type).length,
      }))
        .filter((t) => t.count > 0)
        .sort((a, b) => b.count - a.count),
    };
  })
    .filter((d) => d.count > 0)
    .sort((a, b) => b.medianPricePerSqft - a.medianPricePerSqft);
