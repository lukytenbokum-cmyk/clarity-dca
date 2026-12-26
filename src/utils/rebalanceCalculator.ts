export interface Asset {
  id: string;
  name: string;
  currentValue: number;
  targetWeight: number;
  feeTer?: number;
}

export interface RebalanceResult {
  id: string;
  name: string;
  currentWeight: number;
  targetWeight: number;
  recommendedBuy: number;
  newTotalValue: number;
  newWeight: number;
  diffFromTarget: number;
}

export const DEFAULT_MONTHLY_CONTRIBUTION = 300;

export const DEFAULT_PORTFOLIO_ASSETS: Asset[] = [
  {
    id: "msci-world",
    name: "MSCI World Index",
    currentValue: 4200,
    targetWeight: 70,
    feeTer: 0.12,
  },
  {
    id: "emerging-markets",
    name: "Emergentes",
    currentValue: 800,
    targetWeight: 20,
    feeTer: 0.2,
  },
  {
    id: "global-bonds",
    name: "Renta Fija Global",
    currentValue: 1000,
    targetWeight: 10,
    feeTer: 0.15,
  },
];

function roundToCents(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Reparte una cantidad total (en euros) manteniendo exactitud a nivel de céntimo
 * mediante el método del resto mayor, para que la suma redondeada coincida exactamente.
 */
function distributeWithExactRounding(
  totalAmount: number,
  rawAmounts: number[]
): number[] {
  const totalCents = Math.round(Math.max(0, totalAmount) * 100);
  if (totalCents === 0 || rawAmounts.length === 0) {
    return rawAmounts.map(() => 0);
  }

  const rawCents = rawAmounts.map((v) => Math.max(0, v) * 100);
  const floorCents = rawCents.map((v) => Math.floor(v));
  const usedCents = floorCents.reduce((sum, v) => sum + v, 0);
  let remainderCents = totalCents - usedCents;

  const indexedRemainders = rawCents
    .map((value, index) => ({
      index,
      fraction: value - floorCents[index],
      raw: value,
    }))
    .sort((a, b) => {
      if (b.fraction !== a.fraction) return b.fraction - a.fraction;
      return b.raw - a.raw;
    });

  const finalCents = [...floorCents];
  let cursor = 0;
  while (remainderCents > 0 && indexedRemainders.length > 0) {
    const targetIndex = indexedRemainders[cursor % indexedRemainders.length].index;
    finalCents[targetIndex] += 1;
    remainderCents -= 1;
    cursor += 1;
  }

  return finalCents.map((cents) => cents / 100);
}

/**
 * Calcula cómo repartir el aporte mensual (DCA) para acercar la cartera
 * a sus pesos objetivo sin necesidad de vender participaciones.
 */
export function calculateDcaRebalance(
  assets: Asset[],
  monthlyContribution: number
): RebalanceResult[] {
  if (assets.length === 0) {
    return [];
  }

  const safeContribution = Math.max(0, Number.isFinite(monthlyContribution) ? monthlyContribution : 0);
  const sanitizedAssets = assets.map((asset) => ({
    ...asset,
    currentValue: Math.max(0, Number.isFinite(asset.currentValue) ? asset.currentValue : 0),
    targetWeight: Math.max(0, Number.isFinite(asset.targetWeight) ? asset.targetWeight : 0),
  }));

  const currentTotal = sanitizedAssets.reduce(
    (sum, asset) => sum + asset.currentValue,
    0
  );
  const futureTotal = currentTotal + safeContribution;
  const totalTargetWeight = sanitizedAssets.reduce(
    (sum, asset) => sum + asset.targetWeight,
    0
  );

  const deficits = sanitizedAssets.map((asset) => {
    const idealValue = futureTotal * (asset.targetWeight / 100);
    return Math.max(0, idealValue - asset.currentValue);
  });

  const totalDeficit = deficits.reduce((sum, deficit) => sum + deficit, 0);

  let rawRecommendedBuys: number[];
  if (totalDeficit > 0) {
    rawRecommendedBuys = deficits.map(
      (deficit) => safeContribution * (deficit / totalDeficit)
    );
  } else if (totalTargetWeight > 0) {
    rawRecommendedBuys = sanitizedAssets.map(
      (asset) => safeContribution * (asset.targetWeight / totalTargetWeight)
    );
  } else {
    rawRecommendedBuys = sanitizedAssets.map(() => 0);
  }

  const roundedBuys =
    safeContribution > 0 && (totalDeficit > 0 || totalTargetWeight > 0)
      ? distributeWithExactRounding(safeContribution, rawRecommendedBuys)
      : sanitizedAssets.map(() => 0);

  return sanitizedAssets.map((asset, index) => {
    const recommendedBuy = roundedBuys[index];
    const newTotalValue = roundToCents(asset.currentValue + recommendedBuy);
    const currentWeight =
      currentTotal > 0 ? (asset.currentValue / currentTotal) * 100 : 0;
    const newWeight =
      futureTotal > 0 ? (newTotalValue / futureTotal) * 100 : 0;

    return {
      id: asset.id,
      name: asset.name,
      currentWeight: roundToCents(currentWeight),
      targetWeight: roundToCents(asset.targetWeight),
      recommendedBuy: roundToCents(recommendedBuy),
      newTotalValue,
      newWeight: roundToCents(newWeight),
      diffFromTarget: roundToCents(newWeight - asset.targetWeight),
    };
  });
}

/**
 * Calcula el TER medio ponderado (%) según el valor actual de cada fondo.
 * Si la cartera aún está en 0 €, pondera usando el peso objetivo.
 */
export function calculateWeightedTer(assets: Asset[]): number | null {
  const assetsWithTer = assets.filter(
    (asset) => typeof asset.feeTer === "number" && Number.isFinite(asset.feeTer)
  );
  if (assetsWithTer.length === 0) {
    return null;
  }

  const totalValue = assets.reduce(
    (sum, asset) => sum + Math.max(0, asset.currentValue),
    0
  );

  if (totalValue > 0) {
    const weightedSum = assets.reduce((sum, asset) => {
      const value = Math.max(0, asset.currentValue);
      const ter = typeof asset.feeTer === "number" && Number.isFinite(asset.feeTer)
        ? Math.max(0, asset.feeTer)
        : 0;
      return sum + value * ter;
    }, 0);
    return weightedSum / totalValue;
  }

  const totalWeight = assets.reduce(
    (sum, asset) => sum + Math.max(0, asset.targetWeight),
    0
  );
  if (totalWeight <= 0) {
    return null;
  }

  const weightedByTarget = assets.reduce((sum, asset) => {
    const weight = Math.max(0, asset.targetWeight);
    const ter = typeof asset.feeTer === "number" && Number.isFinite(asset.feeTer)
      ? Math.max(0, asset.feeTer)
      : 0;
    return sum + weight * ter;
  }, 0);

  return weightedByTarget / totalWeight;
}

export function sumTargetWeights(assets: Asset[]): number {
  return roundToCents(
    assets.reduce(
      (sum, asset) =>
        sum + (Number.isFinite(asset.targetWeight) ? asset.targetWeight : 0),
      0
    )
  );
}
