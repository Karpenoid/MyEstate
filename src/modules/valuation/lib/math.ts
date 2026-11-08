import { Matrix, Vector } from "../model/types";

/** Deterministic PRNG (mulberry32) — makes every experiment reproducible */
export type Random = () => number;

export const createRandom = (seed: number): Random => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const shuffle = <T>(items: T[], random: Random): T[] => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

/** Descriptive statistics */
export const sum = (values: Vector) => values.reduce((acc, v) => acc + v, 0);

export const mean = (values: Vector) => (values.length ? sum(values) / values.length : 0);

export const std = (values: Vector) => {
  if (values.length < 2) return 0;
  const m = mean(values);
  return Math.sqrt(sum(values.map((v) => (v - m) ** 2)) / (values.length - 1));
};

export const quantile = (values: Vector, q: number) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
};

export const median = (values: Vector) => quantile(values, 0.5);

/** Matrix helpers */
export const column = (X: Matrix, j: number): Vector => X.map((row) => row[j]);

export const pick = <T>(items: T[], indices: number[]): T[] => indices.map((i) => items[i]);

export const dot = (a: Vector, b: Vector) => {
  let result = 0;
  for (let i = 0; i < a.length; i++) result += a[i] * b[i];
  return result;
};

export const squaredDistance = (a: Vector, b: Vector) => {
  let result = 0;
  for (let i = 0; i < a.length; i++) result += (a[i] - b[i]) ** 2;
  return result;
};

/** Solves A·x = b with Gaussian elimination and partial pivoting */
export const solveLinearSystem = (A: Matrix, b: Vector): Vector => {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(M[row][col]) > Math.abs(M[pivot][col])) pivot = row;
    }
    [M[col], M[pivot]] = [M[pivot], M[col]];

    const pivotValue = M[col][col];
    if (Math.abs(pivotValue) < 1e-12) continue;

    for (let row = col + 1; row < n; row++) {
      const factor = M[row][col] / pivotValue;
      if (factor === 0) continue;
      for (let k = col; k <= n; k++) M[row][k] -= factor * M[col][k];
    }
  }

  const x = new Array<number>(n).fill(0);
  for (let row = n - 1; row >= 0; row--) {
    if (Math.abs(M[row][row]) < 1e-12) continue;
    let acc = M[row][n];
    for (let k = row + 1; k < n; k++) acc -= M[row][k] * x[k];
    x[row] = acc / M[row][row];
  }
  return x;
};

/** Great-circle distance in kilometers */
export const haversineKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
};
