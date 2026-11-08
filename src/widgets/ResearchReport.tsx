"use client";
import { ReactNode, useState } from "react";

import {
  BarChart3,
  Crosshair,
  FlaskConical,
  Layers,
  Loader2,
  Microscope,
  Sigma,
  Sparkles,
  TrendingDown,
  TriangleAlert,
} from "lucide-react";

import {
  HOME_TYPE_LABELS,
  METRIC_DIRECTION,
  METRIC_LABELS,
  MetricId,
  ResearchReport as Report,
  useValuationStore,
} from "@/modules/valuation";
import { formatNumber, formatPercent, formatUsd, formatUsdCompact } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { useEstateStore } from "@/shared/store/EstateStore";
import { Button } from "@/shared/ui/button";
import { BarList, LineChart, ScatterPlot } from "@/shared/ui/charts";

const cardClassName =
  "font-inter border-border/60 bg-background/60 rounded-[24px] border p-4 shadow-sm backdrop-blur-xl sm:p-6";

const Section = ({
  icon,
  title,
  caption,
  children,
  className,
}: {
  icon: ReactNode;
  title: string;
  caption?: string;
  children: ReactNode;
  className?: string;
}) => (
  <section className={cn(cardClassName, className)}>
    <h3 className="text-muted-foreground flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase">
      {icon} {title}
    </h3>
    {caption && <p className="text-muted-foreground mt-1 text-xs leading-relaxed">{caption}</p>}
    <div className="mt-4">{children}</div>
  </section>
);

const StatTile = ({ label, value, hint }: { label: string; value: string; hint?: string }) => (
  <div className="bg-muted/40 border-border/50 rounded-2xl border p-3">
    <p className="text-muted-foreground text-[11px] font-medium">{label}</p>
    <p className="text-foreground mt-0.5 text-xl font-bold tracking-tight tabular-nums">{value}</p>
    {hint && <p className="text-muted-foreground mt-0.5 text-[11px]">{hint}</p>}
  </div>
);

const formatMetric = (metric: MetricId, value: number) => {
  if (metric === "mae" || metric === "rmse") return formatUsdCompact(value);
  if (metric === "r2") return value.toFixed(3);
  return formatPercent(value);
};

const TABLE_METRICS: MetricId[] = ["mape", "mdape", "mae", "rmse", "r2", "within10", "within20"];

const ModelTable = ({ report }: { report: Report }) => {
  const best = (metric: MetricId) => {
    const values = report.models.map((m) => m.metrics.mean[metric]);
    return METRIC_DIRECTION[metric] === "lower" ? Math.min(...values) : Math.max(...values);
  };

  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="w-full min-w-[720px] text-sm">
        <thead>
          <tr className="text-muted-foreground border-border/60 border-b text-left text-xs">
            <th className="py-2 pr-3 font-medium">Model</th>
            {TABLE_METRICS.map((m) => (
              <th key={m} className="px-2 py-2 text-right font-medium">
                {METRIC_LABELS[m]} {METRIC_DIRECTION[m] === "lower" ? "↓" : "↑"}
              </th>
            ))}
            <th className="py-2 pl-2 text-right font-medium">Fit, ms</th>
          </tr>
        </thead>
        <tbody>
          {report.models.map((model) => (
            <tr key={model.id} className="border-border/40 border-b last:border-0">
              <td className="py-2.5 pr-3">
                <p className={cn("font-medium", model.id === report.bestModelId && "text-feature")}>
                  {model.name}
                </p>
                <p className="text-muted-foreground text-[11px]">
                  {Object.entries(model.hyperparameters)
                    .map(([k, v]) => `${k}: ${v}`)
                    .join(" · ")}
                </p>
              </td>
              {TABLE_METRICS.map((metric) => {
                const value = model.metrics.mean[metric];
                return (
                  <td
                    key={metric}
                    className={cn(
                      "px-2 py-2.5 text-right tabular-nums",
                      value === best(metric) && "text-feature font-semibold",
                    )}
                  >
                    {formatMetric(metric, value)}
                    {metric === "mape" && (
                      <span className="text-muted-foreground block text-[11px] font-normal">
                        ± {formatPercent(model.metrics.std.mape)}
                      </span>
                    )}
                  </td>
                );
              })}
              <td className="text-muted-foreground py-2.5 pl-2 text-right tabular-nums">
                {formatNumber(model.fitTimeMs, 1)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const AblationTable = ({ report }: { report: Report }) => (
  <div className="-mx-1 overflow-x-auto px-1">
    <table className="w-full min-w-[480px] text-sm">
      <thead>
        <tr className="text-muted-foreground border-border/60 border-b text-left text-xs">
          <th className="py-2 pr-3 font-medium">Model</th>
          <th className="px-2 py-2 text-right font-medium">MAPE, base</th>
          <th className="px-2 py-2 text-right font-medium">MAPE, + tax</th>
          <th className="px-2 py-2 text-right font-medium">R², base</th>
          <th className="py-2 pl-2 text-right font-medium">R², + tax</th>
        </tr>
      </thead>
      <tbody>
        {report.ablation.map((row) => {
          const improved = row.extended.mape < row.base.mape;
          return (
            <tr key={row.modelId} className="border-border/40 border-b last:border-0">
              <td className="py-2.5 pr-3 font-medium">{row.modelName}</td>
              <td className="px-2 py-2.5 text-right tabular-nums">
                {formatPercent(row.base.mape)}
              </td>
              <td
                className={cn(
                  "px-2 py-2.5 text-right font-semibold tabular-nums",
                  improved ? "text-success-foreground" : "text-destructive",
                )}
              >
                {formatPercent(row.extended.mape)} {improved ? "↓" : "↑"}
              </td>
              <td className="px-2 py-2.5 text-right tabular-nums">{row.base.r2.toFixed(3)}</td>
              <td className="py-2.5 pl-2 text-right tabular-nums">{row.extended.r2.toFixed(3)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

/** Turns the numbers into the textual conclusions of the experiment */
const buildConclusions = (report: Report) => {
  const best = report.models[0];
  const baseline = report.models.find((m) => m.id === "baseline");
  const conclusions: string[] = [];

  conclusions.push(
    `The best model is ${best.name}: MAPE ${formatPercent(best.metrics.mean.mape)} ± ${formatPercent(best.metrics.std.mape)}, median error ${formatPercent(best.metrics.mean.mdape)}, R² = ${best.metrics.mean.r2.toFixed(3)}; ${formatPercent(best.metrics.mean.within20, 0)} of estimates fall within ±20% of the asking price.`,
  );

  if (baseline && baseline.id !== best.id) {
    const gain = (1 - best.metrics.mean.mape / baseline.metrics.mean.mape) * 100;
    conclusions.push(
      `Compared with the appraiser's price-per-sqft baseline (MAPE ${formatPercent(baseline.metrics.mean.mape)}), machine learning reduces the mean relative error by ${formatPercent(gain)}.`,
    );
  }

  const [first, second] = report.importance;
  if (first && second) {
    conclusions.push(
      `The most informative feature groups are "${first.group}" (+${formatPercent(first.importance)} MAPE when permuted) and "${second.group}" (+${formatPercent(second.importance)}).`,
    );
  }

  const improvedByTax = report.ablation.filter((a) => a.extended.mape < a.base.mape).length;
  conclusions.push(
    `Adding the tax assessment improved ${improvedByTax} of ${report.ablation.length} top models — ${improvedByTax > report.ablation.length / 2 ? "the official assessment carries extra market information" : "physical and location features already explain most of the price"}.`,
  );

  const curve = report.learningCurve;
  if (curve.length > 1) {
    const drop = curve[curve.length - 2].testMape - curve[curve.length - 1].testMape;
    conclusions.push(
      drop > 0.5
        ? `The test error is still decreasing at the full sample size (−${formatPercent(drop)} on the last step), so collecting more listings should further improve accuracy.`
        : "The learning curve has flattened — accuracy is now limited by the feature set rather than by the sample size.",
    );
  }

  return conclusions;
};

export const ResearchReport = () => {
  const { report, isResearching, researchError, researchAction } = useValuationStore();
  const { estates } = useEstateStore();
  const [includeLoaded, setIncludeLoaded] = useState(false);

  const run = () => researchAction(includeLoaded ? estates : undefined);

  return (
    <div className="font-inter mt-2 flex w-full flex-col gap-4">
      <section className={cardClassName}>
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-feature flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white shadow-sm">
              <FlaskConical size={16} />
            </div>
            <div>
              <h3 className="text-foreground text-sm font-semibold">
                Comparative study of ML methods for residential property valuation
              </h3>
              <p className="text-muted-foreground text-[11px]">
                7 models · repeated k-fold cross-validation · permutation importance · ablation ·
                learning curve
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="text-muted-foreground flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                className="accent-feature"
                checked={includeLoaded}
                onChange={(e) => setIncludeLoaded(e.target.checked)}
              />
              Include {estates.length} listings loaded on the map
            </label>
            <Button
              onClick={run}
              disabled={isResearching}
              className="bg-feature hover:bg-feature/90 flex items-center gap-2 rounded-full px-5 text-sm font-semibold text-white shadow-md transition-all active:scale-[0.98] disabled:opacity-60"
            >
              {isResearching ? (
                <Loader2 className="animate-spin" size={16} />
              ) : (
                <Sparkles size={16} />
              )}
              {isResearching ? "Running experiment..." : report ? "Run again" : "Run experiment"}
            </Button>
          </div>
        </div>

        {researchError && (
          <p className="text-destructive mt-4 flex items-center gap-2 text-sm">
            <TriangleAlert size={16} /> {researchError}
          </p>
        )}

        {!report && !isResearching && (
          <div className="text-muted-foreground mt-6 grid gap-3 text-xs leading-relaxed md:grid-cols-3">
            <p>
              <span className="text-foreground font-semibold">Data.</span> NYC for-sale listings
              from Zillow, cleaned (outside-NYC, rentals and duplicates removed) and filtered with
              Tukey&apos;s fences on log price and log price per sqft.
            </p>
            <p>
              <span className="text-foreground font-semibold">Method.</span> Every model predicts
              log(price) from 19 engineered features. Quality is measured by repeated k-fold
              cross-validation; preprocessing is fitted inside each fold to avoid data leakage.
            </p>
            <p>
              <span className="text-foreground font-semibold">Models.</span> Price-per-sqft
              baseline, linear and ridge regression, k-NN, CART tree, random forest and gradient
              boosting — all implemented from scratch in TypeScript.
            </p>
          </div>
        )}
      </section>

      {isResearching && !report && (
        <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
          <div className="relative">
            <div className="bg-feature/30 absolute inset-0 animate-pulse rounded-full blur-xl" />
            <Loader2 className="text-feature relative z-10 animate-spin" size={40} />
          </div>
          <p className="text-muted-foreground mt-2 animate-pulse text-xs">
            Training and validating models...
          </p>
        </div>
      )}

      {report && (
        <div
          className={cn("flex flex-col gap-4 transition-opacity", isResearching && "opacity-50")}
        >
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <StatTile
              label="Listings in the sample"
              value={formatNumber(report.dataset.size)}
              hint={`${report.dataset.sources.mock} snapshot · ${report.dataset.sources.collected} collected · ${report.dataset.sources.client} live`}
            />
            <StatTile
              label="Rejected / outliers"
              value={`${report.dataset.rejected} / ${report.dataset.outliers}`}
              hint="validation / Tukey's fences"
            />
            <StatTile label="Median price" value={formatUsdCompact(report.dataset.price.median)} />
            <StatTile
              label="Median price per sqft"
              value={formatUsd(report.dataset.pricePerSqft.median)}
            />
            <StatTile
              label="Validation"
              value={`${report.config.folds}-fold × ${report.config.repeats}`}
              hint={`seed ${report.config.seed}`}
            />
            <StatTile
              label="Experiment time"
              value={`${(report.durationMs / 1000).toFixed(1)} s`}
              hint={new Date(report.generatedAt).toLocaleString()}
            />
          </div>

          <Section
            icon={<Sparkles size={14} className="text-feature" />}
            title="Conclusions"
            className="bg-feature/5 border-feature/20"
          >
            <ol className="text-foreground/90 flex list-decimal flex-col gap-2 pl-5 text-sm leading-relaxed">
              {buildConclusions(report).map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ol>
          </Section>

          <Section
            icon={<Sigma size={14} className="text-feature" />}
            title="Model comparison"
            caption="Mean of the metrics over all validation folds, sorted by MAPE. The best value in each column is highlighted."
          >
            <ModelTable report={report} />
          </Section>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Section
              icon={<BarChart3 size={14} className="text-feature" />}
              title="Mean absolute percentage error"
              caption="Whiskers show ± one standard deviation across folds."
            >
              <BarList
                items={report.models.map((m) => ({
                  id: m.id,
                  label: m.name,
                  value: m.metrics.mean.mape,
                  error: m.metrics.std.mape,
                  highlight: m.id === report.bestModelId,
                }))}
                format={(v) => formatPercent(v)}
              />
            </Section>

            <Section
              icon={<Microscope size={14} className="text-feature" />}
              title="Permutation feature importance"
              caption="Increase of MAPE (percentage points) when a feature group is shuffled — best model."
            >
              <BarList
                items={report.importance.map((f, i) => ({
                  id: f.group,
                  label: f.group,
                  value: f.importance,
                  error: f.std,
                  highlight: i === 0,
                }))}
                format={(v) => `${v.toFixed(1)} pp`}
              />
            </Section>

            <Section
              icon={<Crosshair size={14} className="text-feature" />}
              title="Predicted vs asking price"
              caption="Out-of-fold predictions of the best model. Dashed line — perfect estimate, shaded band — ±20%."
            >
              <ScatterPlot
                points={report.predictions.map((p) => ({
                  id: p.id,
                  x: p.actual,
                  y: p.predicted,
                  label: `${p.borough} · ${HOME_TYPE_LABELS[p.homeType]}`,
                }))}
                xLabel="Asking price"
                yLabel="Predicted price"
                format={formatUsdCompact}
              />
            </Section>

            <Section
              icon={<TrendingDown size={14} className="text-feature" />}
              title="Learning curve"
              caption="MAPE of the best model as a function of the training sample size."
            >
              <LineChart
                xLabels={report.learningCurve.map((p) => `${p.trainSize}`)}
                xTitle="Training listings"
                format={(v) => formatPercent(v, 0)}
                series={[
                  {
                    id: "test",
                    label: "Validation",
                    values: report.learningCurve.map((p) => p.testMape),
                  },
                  {
                    id: "train",
                    label: "Training",
                    values: report.learningCurve.map((p) => p.trainMape),
                    secondary: true,
                  },
                ]}
              />
            </Section>
          </div>

          <Section
            icon={<Layers size={14} className="text-feature" />}
            title="Ablation: tax assessed value"
            caption="Does the official tax assessment add information beyond physical and location features? Top-3 ML models."
          >
            <AblationTable report={report} />
          </Section>
        </div>
      )}
    </div>
  );
};
