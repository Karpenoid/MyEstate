"use client";
import { useCallback, useState } from "react";

import { APIProvider, Map } from "@vis.gl/react-google-maps";
import { MapPinned, MousePointer2 } from "lucide-react";

import { BoroughDetails } from "@/features/BoroughDetails";
import { BOROUGH_FILL, BoroughLayer, boroughOpacity } from "@/features/BoroughLayer";
import { Borough, DistrictStats } from "@/modules/valuation";
import { formatNumber, formatUsd, formatUsdCompact } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

interface DistrictPricesProps {
  stats: DistrictStats[];
  datasetSize: number;
  cityPricePerSqft: number;
}

/** All five boroughs fit on any screen width (fixed zoom crops Staten Island on phones) */
const NYC_BOUNDS = {
  north: 40.915,
  south: 40.496,
  east: -73.7,
  west: -74.256,
  padding: 12,
};

const cardClassName =
  "font-inter border-border/60 bg-background/60 rounded-[24px] border p-4 shadow-sm backdrop-blur-xl sm:p-6";

export const DistrictPrices = ({ stats, datasetSize, cityPricePerSqft }: DistrictPricesProps) => {
  const API_KEY = process.env.NEXT_PUBLIC_GOOGLE_API_KEY as string;

  /** Hover previews a borough, click pins it (the only way on touch screens) */
  const [hovered, setHovered] = useState<Borough | null>(null);
  const [selected, setSelected] = useState<Borough>(stats[0]?.borough ?? "Manhattan");
  const active = hovered ?? selected;
  const activeIndex = stats.findIndex((s) => s.borough === active);

  const handleHover = useCallback((borough: Borough | null) => setHovered(borough), []);
  const handleSelect = useCallback((borough: Borough) => setSelected(borough), []);

  const values = stats.map((s) => s.medianPricePerSqft);
  const min = Math.min(...values);
  const max = Math.max(...values);

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <section className="flex flex-col gap-3">
          <div className="border-border/60 bg-background relative h-[360px] w-full overflow-hidden rounded-[24px] border shadow-sm md:h-[560px] md:rounded-[32px]">
            <APIProvider apiKey={API_KEY}>
              <Map
                defaultBounds={NYC_BOUNDS}
                gestureHandling="greedy"
                disableDefaultUI={true}
                clickableIcons={false}
                mapId="DEMO_MAP_ID"
                style={{ width: "100%", height: "100%" }}
              >
                <BoroughLayer
                  stats={stats}
                  activeBorough={active}
                  onHover={handleHover}
                  onSelect={handleSelect}
                />
              </Map>
            </APIProvider>

            <div className="font-inter border-border/50 bg-background/80 pointer-events-none absolute top-3 left-3 flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium shadow-sm backdrop-blur-lg">
              <MousePointer2 size={12} className="text-feature" />
              <span className="hidden md:inline">Hover a borough for details, click to pin</span>
              <span className="md:hidden">Tap a borough for details</span>
            </div>
          </div>

          <div className="font-inter flex items-center gap-3 px-2">
            <span className="text-muted-foreground text-[11px] whitespace-nowrap">
              Median $/sqft
            </span>
            <span className="text-muted-foreground text-[11px] tabular-nums">{formatUsd(min)}</span>
            <div
              className="h-2 flex-1 rounded-full"
              style={{
                background: `linear-gradient(to right, ${BOROUGH_FILL}${Math.round(
                  boroughOpacity(min, min, max) * 255,
                )
                  .toString(16)
                  .padStart(2, "0")}, ${BOROUGH_FILL}${Math.round(
                  boroughOpacity(max, min, max) * 255,
                )
                  .toString(16)
                  .padStart(2, "0")})`,
              }}
            />
            <span className="text-muted-foreground text-[11px] tabular-nums">{formatUsd(max)}</span>
          </div>
        </section>

        <section className={cardClassName}>
          {activeIndex >= 0 && (
            <BoroughDetails
              stats={stats[activeIndex]}
              rank={activeIndex + 1}
              total={stats.length}
              cityPricePerSqft={cityPricePerSqft}
            />
          )}
        </section>
      </div>

      <section className={cardClassName}>
        <div className="border-border/50 mb-3 flex items-center gap-3 border-b pb-3">
          <div className="bg-feature flex h-8 w-8 items-center justify-center rounded-full text-white shadow-sm">
            <MapPinned size={16} />
          </div>
          <div>
            <h3 className="text-foreground text-sm font-semibold">Prices by borough</h3>
            <p className="text-muted-foreground text-[11px]">
              Based on {formatNumber(datasetSize)} cleaned for-sale listings · NYC median{" "}
              {formatUsd(cityPricePerSqft)}/sqft
            </p>
          </div>
        </div>

        <div className="-mx-1 overflow-x-auto px-1">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="text-muted-foreground border-border/60 border-b text-left text-xs">
                <th className="py-2 pr-3 font-medium">Borough</th>
                <th className="px-2 py-2 text-right font-medium">Listings</th>
                <th className="px-2 py-2 text-right font-medium">Median $/sqft</th>
                <th className="px-2 py-2 text-right font-medium">Median price</th>
                <th className="px-2 py-2 text-right font-medium">Q1 – Q3</th>
                <th className="py-2 pl-2 text-right font-medium">Median area</th>
              </tr>
            </thead>
            <tbody>
              {stats.map((d) => (
                <tr
                  key={d.borough}
                  onMouseEnter={() => setHovered(d.borough)}
                  onMouseLeave={() => setHovered(null)}
                  onClick={() => setSelected(d.borough)}
                  className={cn(
                    "border-border/40 cursor-pointer border-b transition-colors last:border-0",
                    d.borough === active && "bg-feature/5",
                  )}
                >
                  <td
                    className={cn(
                      "py-2.5 pr-3 font-medium",
                      d.borough === active && "text-feature-foreground",
                    )}
                  >
                    {d.borough}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{d.count}</td>
                  <td className="px-2 py-2.5 text-right font-semibold tabular-nums">
                    {formatUsd(d.medianPricePerSqft)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {formatUsdCompact(d.medianPrice)}
                  </td>
                  <td className="text-muted-foreground px-2 py-2.5 text-right tabular-nums">
                    {formatUsdCompact(d.priceQ1)} – {formatUsdCompact(d.priceQ3)}
                  </td>
                  <td className="py-2.5 pl-2 text-right tabular-nums">
                    {formatNumber(d.medianArea)} sqft
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
