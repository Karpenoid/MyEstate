"use client";
import { useEffect, useMemo, useState } from "react";

import { BrainCircuit, Loader2 } from "lucide-react";

import {
  estimateValuation,
  parsePrice,
  toValuationInput,
  ValuationResult,
} from "@/modules/valuation";
import { formatPercent, formatUsdCompact } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { ApiEstate } from "@/shared/types/types";

/** Deviation of the asking price from the model estimate, beyond which a verdict is shown */
const FAIR_THRESHOLD = 0.1;

const getVerdict = (askingPrice: number, valuation: ValuationResult) => {
  const deviation = (askingPrice - valuation.price) / valuation.price;
  if (askingPrice < valuation.low || deviation < -FAIR_THRESHOLD)
    return { label: "Below market", className: "text-success-foreground bg-success/10", deviation };
  if (askingPrice > valuation.high || deviation > FAIR_THRESHOLD)
    return { label: "Above market", className: "text-destructive bg-destructive/10", deviation };
  return { label: "Fair price", className: "text-feature-foreground bg-feature/10", deviation };
};

/** ML estimate of a listing — the listing itself is excluded from the training data */
export const MLEstimate = ({ estate }: { estate: ApiEstate }) => {
  const input = useMemo(() => toValuationInput(estate), [estate]);
  /** Result is keyed by listing id, so a stale estimate is never shown for another listing */
  const [result, setResult] = useState<{ id: string; valuation: ValuationResult | null } | null>(
    null,
  );

  useEffect(() => {
    if (!input) return;

    let isActual = true;
    const id = String(estate.id);
    estimateValuation({ input, excludeId: id })
      .then((valuation) => isActual && setResult({ id, valuation }))
      .catch((error) => {
        console.error("ML estimate failed:", error);
        if (isActual) setResult({ id, valuation: null });
      });

    return () => {
      isActual = false;
    };
  }, [input, estate.id]);

  const askingPrice = parsePrice(estate);
  const isLoading = Boolean(input) && result?.id !== String(estate.id);
  const valuation = result?.id === String(estate.id) ? result.valuation : null;

  if (!isLoading && (!valuation || !askingPrice)) return null;

  return (
    <div className="bg-muted/45 border-border/50 mt-5 rounded-2xl border p-4">
      <h4 className="text-muted-foreground mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase">
        <BrainCircuit size={14} className="text-feature" /> ML estimate
      </h4>

      {isLoading || !valuation || !askingPrice ? (
        <div className="text-muted-foreground flex items-center gap-2 text-xs">
          <Loader2 className="text-feature animate-spin" size={14} /> Training models...
        </div>
      ) : (
        (() => {
          const verdict = getVerdict(askingPrice, valuation);
          return (
            <div className="flex flex-col gap-2">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-2xl font-bold tracking-tight tabular-nums">
                    {formatUsdCompact(valuation.price)}
                  </p>
                  <p className="text-muted-foreground text-xs tabular-nums">
                    80% interval {formatUsdCompact(valuation.low)} –{" "}
                    {formatUsdCompact(valuation.high)}
                  </p>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap",
                    verdict.className,
                  )}
                >
                  {verdict.label} ({verdict.deviation > 0 ? "+" : ""}
                  {formatPercent(verdict.deviation * 100, 0)})
                </span>
              </div>
              <p className="text-muted-foreground text-[11px]">
                {valuation.modelName} · CV MAPE {formatPercent(valuation.cvMape)} · trained on{" "}
                {valuation.datasetSize} other listings
              </p>
            </div>
          );
        })()
      )}
    </div>
  );
};
