export interface FeeCalculatorInput {
  initialAmount: number;
  monthlyContribution: number;
  years: number;
  expectedAnnualReturn: number;
  highFeeRate: number;
  lowFeeRate: number;
}

export interface YearlyFeePoint {
  year: number;
  balanceHighFee: number;
  balanceLowFee: number;
  lostToFees: number;
  totalContributed: number;
}

export interface FeeCalculatorResult {
  finalHighFee: number;
  finalLowFee: number;
  totalLostToFees: number;
  totalContributed: number;
  yearlyData: YearlyFeePoint[];
}

export const DEFAULT_FEE_INPUT: FeeCalculatorInput = {
  initialAmount: 1000,
  monthlyContribution: 200,
  years: 20,
  expectedAnnualReturn: 0.07,
  highFeeRate: 0.015,
  lowFeeRate: 0.0012,
};

function roundToCents(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Calcula la evolución mes a mes de dos carteras con idéntica rentabilidad bruta
 * y distinta comisión anual (TER), aplicando interés compuesto mensual.
 */
export function calculateFeeImpact(
  input: FeeCalculatorInput
): FeeCalculatorResult {
  const initialAmount = Math.max(0, input.initialAmount);
  const monthlyContribution = Math.max(0, input.monthlyContribution);
  const years = Math.min(40, Math.max(1, Math.round(input.years)));
  const expectedAnnualReturn = input.expectedAnnualReturn;
  const highFeeRate = Math.max(0, input.highFeeRate);
  const lowFeeRate = Math.max(0, input.lowFeeRate);

  const monthlyRateHigh = (expectedAnnualReturn - highFeeRate) / 12;
  const monthlyRateLow = (expectedAnnualReturn - lowFeeRate) / 12;

  let balanceHigh = initialAmount;
  let balanceLow = initialAmount;
  let totalContributed = initialAmount;

  const yearlyData: YearlyFeePoint[] = [
    {
      year: 0,
      balanceHighFee: roundToCents(balanceHigh),
      balanceLowFee: roundToCents(balanceLow),
      lostToFees: 0,
      totalContributed: roundToCents(totalContributed),
    },
  ];

  const totalMonths = years * 12;

  for (let month = 1; month <= totalMonths; month++) {
    balanceHigh = (balanceHigh + monthlyContribution) * (1 + monthlyRateHigh);
    balanceLow = (balanceLow + monthlyContribution) * (1 + monthlyRateLow);
    totalContributed += monthlyContribution;

    if (month % 12 === 0) {
      const year = month / 12;
      const roundedHigh = roundToCents(balanceHigh);
      const roundedLow = roundToCents(balanceLow);
      yearlyData.push({
        year,
        balanceHighFee: roundedHigh,
        balanceLowFee: roundedLow,
        lostToFees: roundToCents(roundedLow - roundedHigh),
        totalContributed: roundToCents(totalContributed),
      });
    }
  }

  const finalHighFee = roundToCents(balanceHigh);
  const finalLowFee = roundToCents(balanceLow);
  const totalLostToFees = roundToCents(finalLowFee - finalHighFee);

  return {
    finalHighFee,
    finalLowFee,
    totalLostToFees,
    totalContributed: roundToCents(totalContributed),
    yearlyData,
  };
}
