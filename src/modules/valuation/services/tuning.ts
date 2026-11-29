import { getModel } from "../algorithms/registry";
import { TUNING_SPACES } from "../algorithms/tuning";
import { crossValidate } from "../lib/validation";
import { EstateRecord, ModelTuningResult, TuningCandidate, TuningReport } from "../model/types";

/** Seed deliberately differs from the research experiment (42) to reduce selection bias */
export const TUNING_SEED = 7;
export const TUNING_FOLDS = 5;

/**
 * Grid search: every combination of a model's search space is evaluated with a single
 * 5-fold cross-validation; the combination with the lowest MAPE is selected.
 */
export const runTuning = (records: EstateRecord[], seed = TUNING_SEED): TuningReport => {
  const started = performance.now();

  const models: ModelTuningResult[] = TUNING_SPACES.map((space) => {
    const base = getModel(space.modelId);
    const modelStarted = performance.now();

    const candidates: TuningCandidate[] = space.candidates
      .map((params) => {
        const definition = {
          ...base,
          create: (ctx: Parameters<typeof base.create>[0]) => space.create(params, ctx),
        };
        const result = crossValidate(records, definition, {
          folds: TUNING_FOLDS,
          repeats: 1,
          seed,
          featureSet: "base",
        });
        return {
          params,
          mape: result.summary.mean.mape,
          mapeStd: result.summary.std.mape,
          r2: result.summary.mean.r2,
          fitTimeMs: result.fitTimeMs,
        };
      })
      .sort((a, b) => a.mape - b.mape);

    return {
      modelId: base.id,
      modelName: base.name,
      candidates,
      best: candidates[0],
      durationMs: performance.now() - modelStarted,
    };
  });

  return {
    folds: TUNING_FOLDS,
    seed,
    datasetSize: records.length,
    models,
    durationMs: performance.now() - started,
    generatedAt: new Date().toISOString(),
  };
};
