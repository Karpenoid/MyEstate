const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const usdCompact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});

export const formatUsd = (value: number) => usd.format(value);

export const formatUsdCompact = (value: number) => usdCompact.format(value);

export const formatPercent = (value: number, digits = 1) => `${value.toFixed(digits)}%`;

export const formatNumber = (value: number, digits = 0) =>
  value.toLocaleString("en-US", { maximumFractionDigits: digits });
