/**
 * Downloads official NYC borough boundaries (NYC Open Data, "Borough Boundaries", clipped to
 * shoreline), simplifies them with Douglas–Peucker and saves a light GeoJSON for the map.
 *
 * Usage: node scripts/build-borough-geojson.mjs
 */
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const SOURCE = "https://data.cityofnewyork.us/resource/gthc-hcne.geojson";
const OUTPUT = fileURLToPath(
  new URL("../src/modules/valuation/data/boroughs.json", import.meta.url),
);

/** ~70 m — invisible at city zoom, shrinks the file ~50× */
const TOLERANCE = 0.0007;
/** Drops tiny islands (in squared degrees) */
const MIN_RING_AREA = 0.00002;

const perpendicularDistance = ([x, y], [x1, y1], [x2, y2]) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return Math.hypot(x - x1, y - y1);
  return Math.abs(dy * x - dx * y + x2 * y1 - y2 * x1) / Math.hypot(dx, dy);
};

const simplify = (points) => {
  if (points.length < 3) return points;
  let maxDistance = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = perpendicularDistance(points[i], points[0], points[points.length - 1]);
    if (d > maxDistance) {
      maxDistance = d;
      index = i;
    }
  }
  if (maxDistance <= TOLERANCE) return [points[0], points[points.length - 1]];
  return [...simplify(points.slice(0, index + 1)).slice(0, -1), ...simplify(points.slice(index))];
};

const ringArea = (ring) =>
  Math.abs(
    ring.reduce((acc, [x, y], i) => {
      const [nx, ny] = ring[(i + 1) % ring.length];
      return acc + x * ny - nx * y;
    }, 0),
  ) / 2;

const round = ([x, y]) => [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5];

const main = async () => {
  const response = await fetch(SOURCE);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const source = await response.json();

  const features = source.features.map((feature) => {
    const polygons =
      feature.geometry.type === "Polygon"
        ? [feature.geometry.coordinates]
        : feature.geometry.coordinates;

    const coordinates = polygons
      .filter((polygon) => ringArea(polygon[0]) >= MIN_RING_AREA)
      .map((polygon) =>
        polygon
          .filter((ring) => ringArea(ring) >= MIN_RING_AREA)
          .map((ring) => simplify(ring).map(round)),
      );

    return {
      type: "Feature",
      properties: { borough: feature.properties.boroname ?? feature.properties.boro_name },
      geometry: { type: "MultiPolygon", coordinates },
    };
  });

  await writeFile(OUTPUT, `${JSON.stringify({ type: "FeatureCollection", features })}\n`);
  features.forEach((f) =>
    console.log(
      f.properties.borough,
      f.geometry.coordinates.length,
      "polygons",
      f.geometry.coordinates.flat(2).length,
      "points",
    ),
  );
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
