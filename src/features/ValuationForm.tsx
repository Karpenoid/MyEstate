"use client";
import { FormEvent } from "react";

import { Calculator, Loader2 } from "lucide-react";

import {
  BOROUGHS,
  HOME_TYPE_LABELS,
  HOME_TYPES,
  MODEL_SUMMARIES,
  ModelId,
  useValuationStore,
  ValuationInput,
} from "@/modules/valuation";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";

const fieldClassName =
  "border-border/50 bg-background/40 focus-visible:ring-feature/50 h-9 rounded-full px-3.5 text-sm focus-visible:ring-1";

const selectClassName = `${fieldClassName} border w-full appearance-none outline-none`;

const Field = ({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) => (
  <label className="flex flex-col gap-1.5">
    <span className="text-muted-foreground text-xs font-medium">
      {label}
      {hint && <span className="text-muted-foreground/70 font-normal"> · {hint}</span>}
    </span>
    {children}
  </label>
);

export const ValuationForm = () => {
  const { input, setInput, modelId, setModelId, estimateAction, isEstimating } =
    useValuationStore();

  const numberField = (key: keyof ValuationInput, value: string) =>
    setInput({ [key]: value === "" ? undefined : Number(value) });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    estimateAction();
  };

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Borough">
          <select
            className={selectClassName}
            value={input.borough}
            onChange={(e) => setInput({ borough: e.target.value as ValuationInput["borough"] })}
          >
            {BOROUGHS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Home type">
          <select
            className={selectClassName}
            value={input.homeType}
            onChange={(e) => setInput({ homeType: e.target.value as ValuationInput["homeType"] })}
          >
            {HOME_TYPES.map((t) => (
              <option key={t} value={t}>
                {HOME_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Living area" hint="sqft">
          <Input
            type="number"
            required
            min={100}
            max={50000}
            value={input.livingArea ?? ""}
            onChange={(e) => numberField("livingArea", e.target.value)}
            className={fieldClassName}
          />
        </Field>

        <Field label="Lot area" hint="sqft, optional">
          <Input
            type="number"
            min={0}
            placeholder="No lot (condo)"
            value={input.lotArea ?? ""}
            onChange={(e) => numberField("lotArea", e.target.value)}
            className={fieldClassName}
          />
        </Field>

        <Field label="Bedrooms">
          <Input
            type="number"
            required
            min={0}
            max={30}
            value={input.beds ?? ""}
            onChange={(e) => numberField("beds", e.target.value)}
            className={fieldClassName}
          />
        </Field>

        <Field label="Bathrooms">
          <Input
            type="number"
            required
            min={0}
            max={30}
            step={0.5}
            value={input.baths ?? ""}
            onChange={(e) => numberField("baths", e.target.value)}
            className={fieldClassName}
          />
        </Field>
      </div>

      <Field label="Model">
        <select
          className={selectClassName}
          value={modelId}
          onChange={(e) => setModelId(e.target.value as ModelId | "auto")}
        >
          <option value="auto">Auto — best by cross-validation</option>
          {MODEL_SUMMARIES.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </Field>

      <Button
        type="submit"
        disabled={isEstimating}
        className="bg-feature hover:bg-feature/90 mt-1 flex h-10 items-center gap-2 rounded-full text-sm font-semibold text-white shadow-md transition-all active:scale-[0.98] disabled:opacity-60"
      >
        {isEstimating ? <Loader2 className="animate-spin" size={16} /> : <Calculator size={16} />}
        {isEstimating ? "Training models..." : "Estimate price"}
      </Button>
    </form>
  );
};
