/**
 * Collects NYC for-sale listings from the Zillow search API (RapidAPI) into
 * src/modules/valuation/data/collected.json — the training dataset of the valuation module.
 *
 * Usage: npm run collect-dataset -- [lastPage=20] [startPage=1]
 */
import "dotenv/config";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const OUTPUT = fileURLToPath(
  new URL("../src/modules/valuation/data/collected.json", import.meta.url),
);
const PAGES = Number(process.argv[2]) || 20;
const START_PAGE = Number(process.argv[3]) || 1;
const DELAY_MS = 1500;

/** Each borough is searched by its map bounds — Zillow returns at most ~20 pages per search */
const SEARCHES = [
  { name: "Manhattan", mapBounds: { north: 40.882, south: 40.7, east: -73.907, west: -74.02 } },
  { name: "Brooklyn", mapBounds: { north: 40.739, south: 40.57, east: -73.833, west: -74.042 } },
  { name: "Queens", mapBounds: { north: 40.8, south: 40.541, east: -73.7, west: -73.962 } },
  { name: "Bronx", mapBounds: { north: 40.917, south: 40.785, east: -73.765, west: -73.933 } },
  {
    name: "Staten Island",
    mapBounds: { north: 40.651, south: 40.496, east: -74.052, west: -74.255 },
  },
];

const buildUrl = ({ mapBounds }, page) => {
  const searchQueryState = {
    pagination: { currentPage: page },
    isMapVisible: true,
    mapBounds,
    filterState: { sort: { value: "globalrelevanceex" } },
    isListVisible: true,
    usersSearchTerm: "New York, NY",
  };
  const zillowUrl = `https://www.zillow.com/homes/for_sale/?searchQueryState=${encodeURIComponent(JSON.stringify(searchQueryState))}`;
  return `https://${process.env.RAPIDAPI_HOST}/api/search/byurl?url=${encodeURIComponent(zillowUrl)}&page=${page}`;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const main = async () => {
  if (!process.env.RAPIDAPI_KEY || !process.env.RAPIDAPI_HOST) {
    throw new Error("RAPIDAPI_KEY and RAPIDAPI_HOST must be set in .env");
  }

  const existing = JSON.parse(await readFile(OUTPUT, "utf8").catch(() => "[]"));
  const byId = new Map(existing.map((estate) => [String(estate.id), estate]));
  console.log(`Existing listings: ${byId.size}`);

  for (const search of SEARCHES) {
    for (let page = START_PAGE; page <= PAGES; page++) {
      const response = await fetch(buildUrl(search, page), {
        headers: {
          "x-rapidapi-key": process.env.RAPIDAPI_KEY,
          "x-rapidapi-host": process.env.RAPIDAPI_HOST,
        },
      });

      if (!response.ok) {
        console.warn(`${search.name} p.${page}: HTTP ${response.status}, skipping the search`);
        if (response.status === 429 || response.status === 403) return save(byId);
        break;
      }

      const data = await response.json();
      const results = Array.isArray(data?.results) ? data.results : [];
      const before = byId.size;
      results.forEach((estate) => byId.set(String(estate.id), estate));
      console.log(
        `${search.name} p.${page}: ${results.length} results, +${byId.size - before} new`,
      );

      await save(byId);
      /** Zillow repeats the last page when pagination is exhausted */
      if (results.length === 0 || (page > START_PAGE && byId.size === before)) break;
      await sleep(DELAY_MS);
    }
  }
};

const save = async (byId) => {
  await writeFile(OUTPUT, `${JSON.stringify([...byId.values()], null, 2)}\n`);
};

main()
  .then(() => console.log("Done"))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
