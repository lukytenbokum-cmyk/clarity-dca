const eurNoDecimals = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const eurWithDecimals = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numberFormatterCache = new Map<number, Intl.NumberFormat>();

function getNumberFormatter(decimals: number): Intl.NumberFormat {
  let formatter = numberFormatterCache.get(decimals);
  if (!formatter) {
    formatter = new Intl.NumberFormat("es-ES", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    numberFormatterCache.set(decimals, formatter);
  }
  return formatter;
}

export function formatEUR(
  value: number,
  options?: { decimals?: number; showSign?: boolean }
): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  const decimals = options?.decimals ?? 0;
  const formatted =
    decimals === 0
      ? eurNoDecimals.format(Math.round(safeValue))
      : decimals === 2
        ? eurWithDecimals.format(safeValue)
        : `${getNumberFormatter(decimals).format(safeValue)}\u00a0€`;

  if (options?.showSign && safeValue > 0) {
    return `+${formatted}`;
  }
  return formatted;
}

export function formatCompactEUR(value: number): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  if (Math.abs(safeValue) >= 1_000_000) {
    return `${getNumberFormatter(1).format(safeValue / 1_000_000)}\u00a0M€`;
  }
  if (Math.abs(safeValue) >= 1_000) {
    return `${getNumberFormatter(0).format(safeValue / 1_000)}\u00a0mil\u00a0€`;
  }
  return eurNoDecimals.format(Math.round(safeValue));
}

export function formatPercent(
  valuePercent: number,
  options?: { decimals?: number; showSign?: boolean }
): string {
  const safeValue = Number.isFinite(valuePercent) ? valuePercent : 0;
  const decimals = options?.decimals ?? 2;
  const formatted = `${getNumberFormatter(decimals).format(safeValue)}\u00a0%`;
  if (options?.showSign && safeValue > 0) {
    return `+${formatted}`;
  }
  return formatted;
}

export function formatNumber(value: number, decimals = 0): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  return getNumberFormatter(decimals).format(safeValue);
}

/**
 * Parsea texto numérico en formato español o anglosajón (acepta coma o punto decimal).
 */
export function parseLocaleNumber(raw: string): number {
  const cleaned = raw.trim().replace(/\s/g, "").replace(",", ".");
  if (cleaned === "" || cleaned === "-" || cleaned === ".") {
    return 0;
  }
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}
