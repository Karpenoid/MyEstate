"use client";
import { useEffect, useRef } from "react";

import { AdvancedMarker, useMap } from "@vis.gl/react-google-maps";

import { Borough, BOROUGH_BOUNDARIES, BOROUGH_CENTERS, DistrictStats } from "@/modules/valuation";
import { formatUsd } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

/** Google Maps styles need concrete colors — this is the app's `--feature` blue */
export const BOROUGH_FILL = "#1f8ad6";

/** Sequential encoding: one hue, opacity grows with the median price per sqft */
export const boroughOpacity = (value: number, min: number, max: number) =>
  0.12 + 0.5 * (max > min ? (value - min) / (max - min) : 1);

interface BoroughLayerProps {
  stats: DistrictStats[];
  activeBorough: Borough | null;
  onHover: (borough: Borough | null) => void;
  onSelect: (borough: Borough) => void;
}

/** Borough polygons (Data layer) + price labels, both reacting to hover and click */
export const BoroughLayer = ({ stats, activeBorough, onHover, onSelect }: BoroughLayerProps) => {
  const map = useMap();

  /** Keep the latest callbacks without re-adding the GeoJSON on every render */
  const handlers = useRef({ onHover, onSelect });
  useEffect(() => {
    handlers.current = { onHover, onSelect };
  }, [onHover, onSelect]);

  useEffect(() => {
    if (!map) return;

    const features = map.data.addGeoJson(BOROUGH_BOUNDARIES);
    const boroughOf = (e: google.maps.Data.MouseEvent) =>
      e.feature.getProperty("borough") as Borough;

    const listeners = [
      map.data.addListener("mouseover", (e: google.maps.Data.MouseEvent) =>
        handlers.current.onHover(boroughOf(e)),
      ),
      map.data.addListener("mouseout", () => handlers.current.onHover(null)),
      map.data.addListener("click", (e: google.maps.Data.MouseEvent) =>
        handlers.current.onSelect(boroughOf(e)),
      ),
    ];

    return () => {
      listeners.forEach((listener) => listener.remove());
      features.forEach((feature) => map.data.remove(feature));
    };
  }, [map]);

  useEffect(() => {
    if (!map) return;

    const values = stats.map((s) => s.medianPricePerSqft);
    const min = Math.min(...values);
    const max = Math.max(...values);

    map.data.setStyle((feature) => {
      const borough = feature.getProperty("borough") as Borough;
      const stat = stats.find((s) => s.borough === borough);
      const isActive = borough === activeBorough;
      const opacity = stat ? boroughOpacity(stat.medianPricePerSqft, min, max) : 0.05;

      return {
        fillColor: BOROUGH_FILL,
        fillOpacity: isActive ? Math.min(opacity + 0.2, 0.85) : opacity,
        strokeColor: BOROUGH_FILL,
        strokeOpacity: isActive ? 1 : 0.6,
        strokeWeight: isActive ? 3 : 1,
        zIndex: isActive ? 2 : 1,
        cursor: "pointer",
      };
    });
  }, [map, stats, activeBorough]);

  return (
    <>
      {stats.map(({ borough, medianPricePerSqft }) => (
        <AdvancedMarker
          key={borough}
          position={{
            lat: BOROUGH_CENTERS[borough].latitude,
            lng: BOROUGH_CENTERS[borough].longitude,
          }}
          onClick={() => onSelect(borough)}
        >
          <div
            onMouseEnter={() => onHover(borough)}
            onMouseLeave={() => onHover(null)}
            /** Hidden on phones: at city zoom the pills overlap and cover the tap targets */
            className={cn(
              "font-inter border-border/50 bg-background/80 text-foreground hidden flex-col items-center rounded-full border px-3 py-1 shadow-lg backdrop-blur-lg transition-transform duration-200 md:flex",
              borough === activeBorough && "border-feature scale-110",
            )}
          >
            <span className="text-[11px] leading-tight font-semibold whitespace-nowrap">
              {borough}
            </span>
            <span className="text-muted-foreground text-[10px] leading-tight tabular-nums">
              {formatUsd(medianPricePerSqft)}/sqft
            </span>
          </div>
        </AdvancedMarker>
      ))}
    </>
  );
};
