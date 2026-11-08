"use client";
import Link from "next/link";

import { BrainCircuit, Calculator, Home, TriangleAlert } from "lucide-react";

import { ValuationForm } from "@/features/ValuationForm";
import { HOME_TYPE_LABELS, useValuationStore } from "@/modules/valuation";
import { formatNumber, formatPercent, formatUsd, formatUsdCompact } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/badge";

const cardClassName =
  "font-inter border-border/60 bg-background/60 rounded-[24px] border p-4 shadow-sm backdrop-blur-xl sm:p-6";

const ValuationResultCard = () => {
  const { valuation, estimateError } = useValuationStore();

  if (estimateError) {
    return (
      <div className="text-destructive flex items-center gap-2 text-sm">
        <TriangleAlert size={16} /> {estimateError}
      </div>
    );
  }

  if (!valuation) {
    return (
      <div className="flex min-h-60 flex-1 flex-col items-center justify-center gap-3 text-center">
        <div className="text-feature">
          <BrainCircuit size={36} />
        </div>
        <h4 className="text-sm font-medium">Fill in the parameters of the property</h4>
        <p className="text-muted-foreground max-w-xs text-xs leading-relaxed">
          The models are trained on real NYC listings. The automatic mode picks the algorithm with
          the lowest cross-validated error.
        </p>
      </div>
    );
  }

  const position = ((valuation.price - valuation.low) / (valuation.high - valuation.low)) * 100;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-muted-foreground text-xs font-bold tracking-wider uppercase">
          Estimated market value
        </p>
        <h2 className="text-foreground mt-1 text-4xl font-bold tracking-tight tabular-nums">
          {formatUsd(valuation.price)}
        </h2>
        <p className="text-muted-foreground mt-1 text-sm tabular-nums">
          {formatUsd(valuation.pricePerSqft)} / sqft
        </p>
      </div>

      <div>
        <div className="text-muted-foreground mb-2 flex justify-between text-xs tabular-nums">
          <span>{formatUsdCompact(valuation.low)}</span>
          <span>80% prediction interval</span>
          <span>{formatUsdCompact(valuation.high)}</span>
        </div>
        <div className="bg-feature/15 relative h-2 rounded-full">
          <div
            className="bg-feature border-background absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow"
            style={{ left: `${Math.min(Math.max(position, 0), 100)}%` }}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary" className="bg-feature/10 text-feature-foreground">
          {valuation.modelName}
        </Badge>
        <Badge variant="secondary" className="bg-info/10 text-info-foreground">
          CV MAPE {formatPercent(valuation.cvMape)}
        </Badge>
        <Badge variant="secondary" className="bg-success/10 text-success-foreground">
          Trained on {formatNumber(valuation.datasetSize)} listings
        </Badge>
      </div>

      <div>
        <h4 className="text-muted-foreground mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase">
          <Home size={14} className="text-feature" /> Comparable listings
        </h4>
        <div className="divide-border/50 flex flex-col divide-y">
          {valuation.comparables.map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium">{c.street}</p>
                <p className="text-muted-foreground text-xs">
                  {c.city} · {HOME_TYPE_LABELS[c.homeType]} · {c.beds ?? "–"} bd · {c.baths ?? "–"}{" "}
                  ba · {c.livingArea ? `${formatNumber(c.livingArea)} sqft` : "area n/a"}
                </p>
              </div>
              <span className="shrink-0 font-semibold tabular-nums">
                {formatUsdCompact(c.price)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const PriceEstimator = () => (
  <div className="mt-2 grid w-full grid-cols-1 gap-4 lg:grid-cols-[minmax(0,26rem)_1fr]">
    <section className={cardClassName}>
      <div className="border-border/50 mb-5 flex items-center gap-3 border-b pb-3">
        <div className="bg-feature flex h-8 w-8 items-center justify-center rounded-full text-white shadow-sm">
          <Calculator size={16} />
        </div>
        <div>
          <h3 className="text-foreground text-sm font-semibold">Property valuation</h3>
          <p className="text-muted-foreground text-[11px]">Machine learning price estimate</p>
        </div>
      </div>
      <ValuationForm />
    </section>

    <section className={`${cardClassName} flex flex-col`}>
      <ValuationResultCard />
      <p className="text-muted-foreground border-border/50 mt-6 border-t pt-3 text-[11px] leading-relaxed">
        The estimate is statistical and reflects asking prices of current listings. See how the
        models were compared on the{" "}
        <Link href="/research-page" className="text-feature underline underline-offset-2">
          ML research
        </Link>{" "}
        page.
      </p>
    </section>
  </div>
);
