import { ApiEstate } from "@/shared/types/types";

import { haversineKm, quantile } from "./math";
import {
  BOROUGH_CENTERS,
  BOROUGHS,
  HOME_TYPES,
  MIN_VALID_PRICE,
  SQFT_PER_ACRE,
} from "../config/constants";
import { Borough, DataSource, EstateRecord, HomeType, ValuationInput } from "../model/types";

const ZIP_PREFIX_TO_BOROUGH: Record<string, Borough> = {
  "100": "Manhattan",
  "101": "Manhattan",
  "102": "Manhattan",
  "103": "Staten Island",
  "104": "Bronx",
  "112": "Brooklyn",
  "110": "Queens",
  "111": "Queens",
  "113": "Queens",
  "114": "Queens",
  "116": "Queens",
};

const CITY_TO_BOROUGH: Record<string, Borough> = {
  "new york": "Manhattan",
  manhattan: "Manhattan",
  brooklyn: "Brooklyn",
  bronx: "Bronx",
  "staten island": "Staten Island",
  queens: "Queens",
};

const toPositiveNumber = (value: unknown): number | undefined => {
  const numeric = typeof value === "string" ? Number(value.replace(/[^0-9.]+/g, "")) : value;
  return typeof numeric === "number" && Number.isFinite(numeric) && numeric > 0
    ? numeric
    : undefined;
};

export const parsePrice = (estate: ApiEstate) =>
  toPositiveNumber(estate.unformattedPrice) ?? toPositiveNumber(estate.price);

export const normalizeHomeType = (value?: string): HomeType => {
  const normalized = (value ?? "").toUpperCase() as HomeType;
  return HOME_TYPES.includes(normalized) ? normalized : "OTHER";
};

export const nearestBorough = (latitude: number, longitude: number): Borough =>
  BOROUGHS.reduce((best, borough) => {
    const center = BOROUGH_CENTERS[borough];
    const bestCenter = BOROUGH_CENTERS[best];
    return haversineKm(latitude, longitude, center.latitude, center.longitude) <
      haversineKm(latitude, longitude, bestCenter.latitude, bestCenter.longitude)
      ? borough
      : best;
  }, BOROUGHS[0]);

/** Returns null for listings outside the five boroughs (NJ, Westchester, Long Island) */
export const detectBorough = (estate: ApiEstate): Borough | null => {
  if (estate.address?.state && estate.address.state !== "NY") return null;

  const zipcode = estate.zipcode ?? estate.address?.zipcode;
  if (zipcode) return ZIP_PREFIX_TO_BOROUGH[zipcode.slice(0, 3)] ?? null;

  const byCity = CITY_TO_BOROUGH[(estate.address?.city ?? "").trim().toLowerCase()];
  if (byCity) return byCity;

  if (estate.latLong) return nearestBorough(estate.latLong.latitude, estate.latLong.longitude);

  return null;
};

const toLotArea = (estate: ApiEstate) => {
  const value = toPositiveNumber(estate.lotAreaValue);
  if (!value) return undefined;
  return estate.lotAreaUnit?.toLowerCase().startsWith("acre") ? value * SQFT_PER_ACRE : value;
};

/** Converts a raw Zillow listing into a clean dataset row (or rejects it) */
export const toRecord = (estate: ApiEstate, source: DataSource): EstateRecord | null => {
  const price = parsePrice(estate);
  const borough = detectBorough(estate);

  if (!price || price < MIN_VALID_PRICE || !borough) return null;
  if (estate.homeStatus && estate.homeStatus !== "FOR_SALE") return null;

  return {
    id: String(estate.id),
    price,
    livingArea: toPositiveNumber(estate.livingArea) ?? toPositiveNumber(estate.area),
    beds: toPositiveNumber(estate.beds),
    baths: toPositiveNumber(estate.baths),
    lotArea: toLotArea(estate),
    taxAssessedValue: toPositiveNumber(estate.taxAssessedValue),
    latitude: estate.latLong?.latitude,
    longitude: estate.latLong?.longitude,
    homeType: normalizeHomeType(estate.homeType),
    borough,
    street: estate.address?.street ?? "",
    city: estate.address?.city ?? "",
    zipcode: estate.zipcode ?? estate.address?.zipcode,
    source,
  };
};

/** Maps a listing to the estimator input (used to value listings shown on the map) */
export const toValuationInput = (estate: ApiEstate): ValuationInput | null => {
  const borough = detectBorough(estate);
  const livingArea = toPositiveNumber(estate.livingArea) ?? toPositiveNumber(estate.area);
  if (!borough || !livingArea) return null;

  return {
    livingArea,
    beds: toPositiveNumber(estate.beds) ?? 0,
    baths: toPositiveNumber(estate.baths) ?? 0,
    homeType: normalizeHomeType(estate.homeType),
    borough,
    lotArea: toLotArea(estate),
    latitude: estate.latLong?.latitude,
    longitude: estate.latLong?.longitude,
  };
};

/**
 * Tukey's fences (Q1 − k·IQR, Q3 + k·IQR) on log(price) and log(price per sqft).
 * Removes data errors and ultra-luxury listings that do not represent the mass market.
 */
export const removeOutliers = (records: EstateRecord[], k = 1.5) => {
  const fences = (values: number[]) => {
    const q1 = quantile(values, 0.25);
    const q3 = quantile(values, 0.75);
    return [q1 - k * (q3 - q1), q3 + k * (q3 - q1)] as const;
  };
  const logPpsf = (r: EstateRecord) => Math.log(r.price / (r.livingArea as number));

  const [priceLow, priceHigh] = fences(records.map((r) => Math.log(r.price)));
  const [ppsfLow, ppsfHigh] = fences(records.filter((r) => r.livingArea).map(logPpsf));

  const clean = records.filter((r) => {
    const logPrice = Math.log(r.price);
    if (logPrice < priceLow || logPrice > priceHigh) return false;
    if (r.livingArea && (logPpsf(r) < ppsfLow || logPpsf(r) > ppsfHigh)) return false;
    return true;
  });

  return { records: clean, removed: records.length - clean.length };
};

/** Cleans, validates and de-duplicates listings coming from several sources */
export const buildDataset = (
  sources: { estates: ApiEstate[]; source: DataSource }[],
): EstateRecord[] => {
  const byId = new Map<string, EstateRecord>();

  sources.forEach(({ estates, source }) => {
    estates.forEach((estate) => {
      const record = toRecord(estate, source);
      if (record && !byId.has(record.id)) byId.set(record.id, record);
    });
  });

  return [...byId.values()];
};
