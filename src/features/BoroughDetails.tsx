import { Bath, BedDouble, Fence, Ruler, TrendingDown, TrendingUp } from "lucide-react";

import { DistrictStats, HOME_TYPE_LABELS } from "@/modules/valuation";
import { formatNumber, formatPercent, formatUsd, formatUsdCompact } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

interface BoroughDetailsProps {
  stats: DistrictStats;
  rank: number;
  total: number;
  cityPricePerSqft: number;
}

const Metric = ({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) => (
  <div className="bg-muted/40 border-border/50 flex items-center gap-2.5 rounded-2xl border p-3">
    <div className="text-feature shrink-0">{icon}</div>
    <div className="min-w-0">
      <p className="text-muted-foreground text-[11px]">{label}</p>
      <p className="text-foreground text-sm font-semibold tabular-nums">{value}</p>
    </div>
  </div>
);

/** Detailed real estate statistics of one borough (shown next to the map) */
export const BoroughDetails = ({ stats, rank, total, cityPricePerSqft }: BoroughDetailsProps) => {
  const vsCity = (stats.medianPricePerSqft / cityPricePerSqft - 1) * 100;
  const isAbove = vsCity >= 0;
  const typeMax = Math.max(...stats.homeTypes.map((t) => t.count));

  /** Position of the interquartile range on a 0…Q3×1.2 scale */
  const scaleMax = stats.priceQ3 * 1.2;
  const pos = (value: number) => `${Math.min((value / scaleMax) * 100, 100)}%`;

  return (
    <div className="font-inter flex flex-col gap-5">
      <div>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-foreground text-2xl font-bold tracking-tight">{stats.borough}</h3>
          <span className="bg-feature/10 text-feature-foreground rounded-full px-2.5 py-1 text-[11px] font-semibold">
            #{rank} of {total} by $/sqft
          </span>
        </div>
        <p className="text-muted-foreground mt-0.5 text-xs">
          {formatNumber(stats.count)} for-sale listings
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="text-muted-foreground text-xs font-bold tracking-wider uppercase">
            Median price
          </p>
          <p className="text-foreground mt-1 text-3xl font-bold tracking-tight tabular-nums">
            {formatUsdCompact(stats.medianPrice)}
          </p>
          <p className="text-muted-foreground text-xs tabular-nums">
            mean {formatUsdCompact(stats.meanPrice)}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground text-xs font-bold tracking-wider uppercase">
            Price per sqft
          </p>
          <p className="text-foreground mt-1 text-3xl font-bold tracking-tight tabular-nums">
            {formatUsd(stats.medianPricePerSqft)}
          </p>
          <p
            className={cn(
              "flex items-center gap-1 text-xs font-medium tabular-nums",
              isAbove ? "text-destructive" : "text-success-foreground",
            )}
          >
            {isAbove ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
            {isAbove ? "+" : ""}
            {formatPercent(vsCity, 0)} vs NYC median
          </p>
        </div>
      </div>

      <div>
        <p className="text-muted-foreground mb-2 text-xs font-medium">
          Middle 50% of prices (Q1 – Q3)
        </p>
        <div className="bg-muted relative h-2 rounded-full">
          <div
            className="bg-feature/60 absolute h-2 rounded-full"
            style={{
              left: pos(stats.priceQ1),
              width: `calc(${pos(stats.priceQ3)} - ${pos(stats.priceQ1)})`,
            }}
          />
          <div
            className="bg-feature border-background absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
            style={{ left: pos(stats.medianPrice) }}
          />
        </div>
        <div className="text-muted-foreground mt-1.5 flex justify-between text-[11px] tabular-nums">
          <span>{formatUsdCompact(stats.priceQ1)}</span>
          <span>median {formatUsdCompact(stats.medianPrice)}</span>
          <span>{formatUsdCompact(stats.priceQ3)}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <Metric
          icon={<Ruler size={16} />}
          label="Median living area"
          value={`${formatNumber(stats.medianArea)} sqft`}
        />
        <Metric
          icon={<Fence size={16} />}
          label="With a land lot"
          value={formatPercent(stats.withLotShare, 0)}
        />
        <Metric
          icon={<BedDouble size={16} />}
          label="Median bedrooms"
          value={`${stats.medianBeds}`}
        />
        <Metric icon={<Bath size={16} />} label="Median bathrooms" value={`${stats.medianBaths}`} />
      </div>

      <div>
        <p className="text-muted-foreground mb-2 text-xs font-bold tracking-wider uppercase">
          Housing stock
        </p>
        <div className="flex flex-col gap-1.5">
          {stats.homeTypes.map(({ type, count }) => (
            <div key={type} className="grid grid-cols-[6.5rem_1fr_3.5rem] items-center gap-2">
              <span className="text-muted-foreground truncate text-xs">
                {HOME_TYPE_LABELS[type]}
              </span>
              <div className="h-2">
                <div
                  className="bg-feature/60 h-2 rounded-r-[4px]"
                  style={{ width: `${(count / typeMax) * 100}%` }}
                />
              </div>
              <span className="text-foreground text-right text-xs tabular-nums">
                {formatPercent((count / stats.count) * 100, 0)}
              </span>
            </div>
          ))}
        </div>
      </div>

      <p className="text-muted-foreground text-[11px] tabular-nums">
        Price per sqft range: {formatUsd(stats.minPricePerSqft)} –{" "}
        {formatUsd(stats.maxPricePerSqft)}
      </p>
    </div>
  );
};
