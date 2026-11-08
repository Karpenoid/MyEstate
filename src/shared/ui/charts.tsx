"use client";
import { ReactNode, useEffect, useRef, useState } from "react";

import { cn } from "@/shared/lib/utils";

/** ------------------------------ Bar list ------------------------------ */
export interface BarItem {
  id: string;
  label: string;
  value: number;
  /** ± spread shown as a whisker (e.g. std across CV folds) */
  error?: number;
  highlight?: boolean;
  hint?: string;
}

interface BarListProps {
  items: BarItem[];
  format: (value: number) => string;
  className?: string;
}

/** Horizontal bars — the clearest form to compare one magnitude across categories */
export const BarList = ({ items, format, className }: BarListProps) => {
  const max = Math.max(...items.map((i) => i.value + (i.error ?? 0)), Number.EPSILON);
  const hasErrors = items.some((i) => i.error);

  return (
    <div className={cn("flex flex-col gap-2.5", className)}>
      {items.map(({ id, label, value, error, highlight, hint }) => (
        <div
          key={id}
          className={cn(
            /** Phones: label on its own line above the bar; wider screens: one row */
            "group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1",
            hasErrors
              ? "sm:grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_7.5rem]"
              : "sm:grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_4.5rem]",
          )}
          title={hint}
        >
          <span
            className={cn(
              "col-span-2 truncate text-xs sm:col-span-1",
              highlight ? "text-foreground font-semibold" : "text-muted-foreground",
            )}
            title={label}
          >
            {label}
          </span>
          <div className="relative flex h-5 items-center">
            <div
              className={cn(
                "h-3 rounded-r-[4px] transition-opacity group-hover:opacity-100",
                highlight ? "bg-feature" : "bg-feature/45 opacity-90",
              )}
              style={{ width: `${Math.max((Math.max(value, 0) / max) * 100, 0.5)}%` }}
            />
            {error !== undefined && error > 0 && (
              <div
                className="bg-foreground/50 absolute top-1/2 h-px"
                style={{
                  left: `${(Math.max(value - error, 0) / max) * 100}%`,
                  width: `${((Math.min(value + error, max) - Math.max(value - error, 0)) / max) * 100}%`,
                }}
              />
            )}
          </div>
          <span className="text-foreground text-xs font-medium whitespace-nowrap tabular-nums">
            {format(value)}
            {error !== undefined && error > 0 && (
              <span className="text-muted-foreground font-normal"> ± {format(error)}</span>
            )}
          </span>
        </div>
      ))}
    </div>
  );
};

/** ------------------------------ Tooltip ------------------------------ */
const ChartTooltip = ({ x, y, children }: { x: number; y: number; children: ReactNode }) => (
  <div
    className="border-border/60 bg-background/90 pointer-events-none absolute z-10 min-w-36 -translate-x-1/2 -translate-y-[calc(100%+10px)] rounded-xl border px-3 py-2 text-xs shadow-md backdrop-blur-md"
    /** Clamped so the tooltip never sticks out of a narrow (mobile) card */
    style={{ left: `${Math.min(Math.max(x, 22), 78)}%`, top: `${y}%` }}
  >
    {children}
  </div>
);

/**
 * SVG frame sized to the real container width, so text keeps its pixel size
 * on phones instead of being scaled down together with a fixed viewBox.
 */
const useChartFrame = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(Math.round(entry.contentRect.width), 280)),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const compact = width < 480;
  return {
    ref,
    compact,
    W: width,
    H: compact ? Math.round(width * 0.9) : 400,
    PAD: compact
      ? { top: 28, right: 12, bottom: 44, left: 58 }
      : { top: 16, right: 20, bottom: 44, left: 84 },
  };
};

/** ------------------------------ Scatter (log-log) ------------------------------ */
export interface ScatterPoint {
  id: string;
  x: number;
  y: number;
  label: string;
}

interface ScatterPlotProps {
  points: ScatterPoint[];
  xLabel: string;
  yLabel: string;
  format: (value: number) => string;
  /** Relative band around y = x, e.g. 0.2 for ±20% */
  band?: number;
}

/** Predicted vs actual on log axes: the diagonal is a perfect prediction */
export const ScatterPlot = ({ points, xLabel, yLabel, format, band = 0.2 }: ScatterPlotProps) => {
  const [active, setActive] = useState<ScatterPoint | null>(null);
  const { ref, compact, W, H, PAD } = useChartFrame();
  /** Hundreds of points — smaller translucent dots so overlaps stay readable */
  const isDense = points.length > 300;

  const values = points.flatMap((p) => [p.x, p.y]).filter((v) => v > 0);
  const min = Math.log10(Math.min(...values) * 0.85);
  const max = Math.log10(Math.max(...values) * 1.15);
  const sx = (v: number) =>
    PAD.left + ((Math.log10(v) - min) / (max - min)) * (W - PAD.left - PAD.right);
  const sy = (v: number) =>
    H - PAD.bottom - ((Math.log10(v) - min) / (max - min)) * (H - PAD.top - PAD.bottom);

  const tickCount = compact ? 4 : 5;
  const ticks = Array.from(
    { length: tickCount },
    (_, i) => 10 ** (min + ((max - min) * (i + 0.5)) / tickCount),
  );
  const lo = 10 ** min;
  const hi = 10 ** max;

  return (
    <div ref={ref} className="relative w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label={`${yLabel} vs ${xLabel}`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={sx(t)}
              x2={sx(t)}
              y1={PAD.top}
              y2={H - PAD.bottom}
              className="stroke-border"
            />
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={sy(t)}
              y2={sy(t)}
              className="stroke-border"
            />
            <text
              x={sx(t)}
              y={H - PAD.bottom + 18}
              textAnchor="middle"
              className="fill-muted-foreground text-[11px]"
            >
              {format(t)}
            </text>
            <text
              x={PAD.left - 8}
              y={sy(t) + 4}
              textAnchor="end"
              className="fill-muted-foreground text-[11px]"
            >
              {format(t)}
            </text>
          </g>
        ))}

        <polygon
          points={`${sx(lo)},${sy(lo * (1 + band))} ${sx(hi / (1 + band))},${sy(hi)} ${sx(hi)},${sy(hi)} ${sx(hi)},${sy(hi * (1 - band))} ${sx(lo)},${sy(lo * (1 - band))}`}
          className="fill-feature/8"
        />
        <line
          x1={sx(lo)}
          y1={sy(lo)}
          x2={sx(hi)}
          y2={sy(hi)}
          className="stroke-foreground/40"
          strokeDasharray="4 4"
          strokeWidth={1.5}
        />

        {points.map((p) => (
          <g key={p.id} onMouseEnter={() => setActive(p)} onMouseLeave={() => setActive(null)}>
            <circle cx={sx(p.x)} cy={sy(p.y)} r={12} fill="transparent" />
            <circle
              cx={sx(p.x)}
              cy={sy(p.y)}
              r={active?.id === p.id ? 6 : isDense ? 3 : 4.5}
              className={cn(
                "fill-feature stroke-background transition-all",
                active && active.id !== p.id && "opacity-40",
              )}
              fillOpacity={isDense && active?.id !== p.id ? 0.55 : 1}
              strokeWidth={isDense ? 0.75 : 2}
            />
          </g>
        ))}

        <text
          x={(W + PAD.left) / 2}
          y={H - 6}
          textAnchor="middle"
          className="fill-muted-foreground text-[12px]"
        >
          {xLabel}
        </text>
        {compact ? (
          <text x={PAD.left} y={14} className="fill-muted-foreground text-[12px]">
            {yLabel} ↑
          </text>
        ) : (
          <text
            x={14}
            y={(H - PAD.bottom) / 2}
            textAnchor="middle"
            transform={`rotate(-90 14 ${(H - PAD.bottom) / 2})`}
            className="fill-muted-foreground text-[12px]"
          >
            {yLabel}
          </text>
        )}
      </svg>

      {active && (
        <ChartTooltip x={(sx(active.x) / W) * 100} y={(sy(active.y) / H) * 100}>
          <p className="text-foreground mb-1 font-semibold">{active.label}</p>
          <p className="text-muted-foreground">
            {xLabel}: <span className="text-foreground tabular-nums">{format(active.x)}</span>
          </p>
          <p className="text-muted-foreground">
            {yLabel}: <span className="text-foreground tabular-nums">{format(active.y)}</span>
          </p>
          <p className="text-muted-foreground">
            Error:{" "}
            <span className="text-foreground tabular-nums">
              {(((active.y - active.x) / active.x) * 100).toFixed(1)}%
            </span>
          </p>
        </ChartTooltip>
      )}
    </div>
  );
};

/** ------------------------------ Line chart ------------------------------ */
export interface LineSeries {
  id: string;
  label: string;
  values: number[];
  /** Secondary series are drawn gray and dashed, so identity never relies on color alone */
  secondary?: boolean;
}

interface LineChartProps {
  xLabels: string[];
  series: LineSeries[];
  format: (value: number) => string;
  xTitle: string;
}

export const LineChart = ({ xLabels, series, format, xTitle }: LineChartProps) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const { ref, W, H, PAD } = useChartFrame();

  const all = series.flatMap((s) => s.values);
  const max = Math.max(...all) * 1.1;
  const min = 0;
  const sx = (i: number) =>
    PAD.left + (i / Math.max(xLabels.length - 1, 1)) * (W - PAD.left - PAD.right - 70);
  const sy = (v: number) => H - PAD.bottom - ((v - min) / (max - min)) * (H - PAD.top - PAD.bottom);
  const ticks = Array.from({ length: 5 }, (_, i) => min + ((max - min) * i) / 4);

  return (
    <div ref={ref} className="relative w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label={series.map((s) => s.label).join(", ")}
        onMouseLeave={() => setActiveIndex(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={sy(t)}
              y2={sy(t)}
              className="stroke-border"
            />
            <text
              x={PAD.left - 8}
              y={sy(t) + 4}
              textAnchor="end"
              className="fill-muted-foreground text-[11px]"
            >
              {format(t)}
            </text>
          </g>
        ))}
        {xLabels.map((label, i) => (
          <text
            key={label}
            x={sx(i)}
            y={H - PAD.bottom + 18}
            textAnchor="middle"
            className="fill-muted-foreground text-[11px]"
          >
            {label}
          </text>
        ))}

        {activeIndex !== null && (
          <line
            x1={sx(activeIndex)}
            x2={sx(activeIndex)}
            y1={PAD.top}
            y2={H - PAD.bottom}
            className="stroke-foreground/30"
          />
        )}

        {series.map((s) => {
          const last = s.values.length - 1;
          return (
            <g key={s.id}>
              <polyline
                points={s.values.map((v, i) => `${sx(i)},${sy(v)}`).join(" ")}
                fill="none"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                strokeDasharray={s.secondary ? "6 5" : undefined}
                className={s.secondary ? "stroke-muted-foreground" : "stroke-feature"}
              />
              {s.values.map((v, i) => (
                <circle
                  key={i}
                  cx={sx(i)}
                  cy={sy(v)}
                  r={activeIndex === i ? 5.5 : 4}
                  strokeWidth={2}
                  className={cn(
                    "stroke-background",
                    s.secondary ? "fill-muted-foreground" : "fill-feature",
                  )}
                />
              ))}
              <text
                x={sx(last) + 10}
                y={sy(s.values[last]) + 4}
                className="fill-foreground text-[11px] font-medium"
              >
                {s.label}
              </text>
            </g>
          );
        })}

        {xLabels.map((label, i) => (
          <rect
            key={`hit-${label}`}
            x={sx(i) - 30}
            y={PAD.top}
            width={60}
            height={H - PAD.top - PAD.bottom}
            fill="transparent"
            onMouseEnter={() => setActiveIndex(i)}
          />
        ))}

        <text
          x={(W + PAD.left) / 2}
          y={H - 6}
          textAnchor="middle"
          className="fill-muted-foreground text-[12px]"
        >
          {xTitle}
        </text>
      </svg>

      {activeIndex !== null && (
        <ChartTooltip
          x={(sx(activeIndex) / W) * 100}
          y={(sy(Math.max(...series.map((s) => s.values[activeIndex]))) / H) * 100}
        >
          <p className="text-foreground mb-1 font-semibold">{xLabels[activeIndex]}</p>
          {series.map((s) => (
            <p key={s.id} className="text-muted-foreground flex justify-between gap-4">
              {s.label}
              <span className="text-foreground tabular-nums">{format(s.values[activeIndex])}</span>
            </p>
          ))}
        </ChartTooltip>
      )}
    </div>
  );
};
