"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  RotateCcw,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  calculateFeeImpact,
  DEFAULT_FEE_INPUT,
  type FeeCalculatorInput,
  type YearlyFeePoint,
} from "@/utils/feesCalculator";
import {
  formatCompactEUR,
  formatEUR,
  formatPercent,
} from "@/utils/formatters";
import { SliderControl } from "./SliderControl";

interface FeeSimulatorTabProps {
  onGoToPortfolio: () => void;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: YearlyFeePoint }>;
}

const emptySubscribe = () => () => {};

function FeeChartTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const point = payload[0].payload;
  const isLosing = point.lostToFees >= 0;

  return (
    <div className="min-w-[230px] rounded-xl border border-slate-200 bg-white/95 p-3.5 shadow-lg shadow-slate-900/5 backdrop-blur-sm">
      <div className="mb-2.5 flex items-center justify-between border-b border-slate-100 pb-2">
        <span className="text-xs font-semibold text-slate-900">
          {point.year === 0 ? "Inicio (Año 0)" : `Año ${point.year}`}
        </span>
        <span className="text-[11px] font-medium text-slate-400">
          Proyección anual
        </span>
      </div>

      <div className="space-y-2 text-xs">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-2 text-slate-600">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
            Fondo indexado
          </span>
          <span className="font-semibold text-emerald-700 tabular-nums">
            {formatEUR(point.balanceLowFee)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-2 text-slate-600">
            <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
            Fondo bancario
          </span>
          <span className="font-semibold text-slate-900 tabular-nums">
            {formatEUR(point.balanceHighFee)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-2 text-slate-500">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
            Total aportado
          </span>
          <span className="font-medium text-slate-600 tabular-nums">
            {formatEUR(point.totalContributed)}
          </span>
        </div>
      </div>

      {point.year > 0 && (
        <div className="mt-2.5 flex items-center justify-between gap-4 border-t border-slate-100 pt-2 text-xs">
          <span className="font-medium text-slate-600">
            {isLosing ? "Perdido en comisiones" : "Diferencia a favor"}
          </span>
          <span
            className={`font-bold tabular-nums ${
              isLosing ? "text-red-600" : "text-emerald-600"
            }`}
          >
            {formatEUR(Math.abs(point.lostToFees))}
          </span>
        </div>
      )}
    </div>
  );
}

export function FeeSimulatorTab({ onGoToPortfolio }: FeeSimulatorTabProps) {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [params, setParams] = useState<FeeCalculatorInput>(DEFAULT_FEE_INPUT);

  const result = useMemo(() => calculateFeeImpact(params), [params]);

  const lostPercentOfFinal =
    result.finalLowFee > 0
      ? (result.totalLostToFees / result.finalLowFee) * 100
      : 0;

  const equivalentMonths =
    params.monthlyContribution > 0
      ? Math.round(Math.abs(result.totalLostToFees) / params.monthlyContribution)
      : 0;

  const isHigherCurrentFee = result.totalLostToFees >= 0;

  const isDefault =
    params.initialAmount === DEFAULT_FEE_INPUT.initialAmount &&
    params.monthlyContribution === DEFAULT_FEE_INPUT.monthlyContribution &&
    params.years === DEFAULT_FEE_INPUT.years &&
    params.expectedAnnualReturn === DEFAULT_FEE_INPUT.expectedAnnualReturn &&
    params.highFeeRate === DEFAULT_FEE_INPUT.highFeeRate &&
    params.lowFeeRate === DEFAULT_FEE_INPUT.lowFeeRate;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Panel izquierdo: Controles */}
      <section
        aria-label="Parámetros de simulación"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 lg:col-span-5 xl:col-span-4"
      >
        <div className="mb-5 flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-slate-900">
              Tu plan de inversión
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Ajusta los controles para ver el impacto real del interés compuesto.
            </p>
          </div>
          {!isDefault && (
            <button
              type="button"
              onClick={() => setParams(DEFAULT_FEE_INPUT)}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              title="Restablecer valores por defecto"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reiniciar
            </button>
          )}
        </div>

        <div className="space-y-5">
          <SliderControl
            label="Aportación inicial"
            value={params.initialAmount}
            min={0}
            max={50000}
            step={500}
            unit="€"
            decimals={0}
            onChange={(value) =>
              setParams((prev) => ({ ...prev, initialAmount: value }))
            }
          />

          <SliderControl
            label="Aportación mensual"
            value={params.monthlyContribution}
            min={0}
            max={3000}
            step={25}
            unit="€"
            decimals={0}
            onChange={(value) =>
              setParams((prev) => ({ ...prev, monthlyContribution: value }))
            }
          />

          <SliderControl
            label="¿Durante cuántos años?"
            value={params.years}
            min={1}
            max={40}
            step={1}
            unit="años"
            unitSingular="año"
            decimals={0}
            onChange={(value) =>
              setParams((prev) => ({ ...prev, years: Math.round(value) }))
            }
          />

          <div className="border-t border-slate-100 pt-5">
            <SliderControl
              label="Rentabilidad anual esperada"
              helperText="Histórico medio global antes de comisiones (7 % anual de media)."
              value={Number((params.expectedAnnualReturn * 100).toFixed(2))}
              min={1}
              max={14}
              step={0.25}
              unit="%"
              decimals={2}
              onChange={(value) =>
                setParams((prev) => ({
                  ...prev,
                  expectedAnnualReturn: value / 100,
                }))
              }
            />
          </div>

          <div className="space-y-5 border-t border-slate-100 pt-5">
            <SliderControl
              label="Comisión de tu fondo actual"
              helperText="Media habitual en fondos bancarios tradicionales."
              value={Number((params.highFeeRate * 100).toFixed(2))}
              min={0}
              max={3.5}
              step={0.05}
              unit="%"
              decimals={2}
              accent="red"
              onChange={(value) =>
                setParams((prev) => ({ ...prev, highFeeRate: value / 100 }))
              }
            />

            <SliderControl
              label="Comisión del fondo indexado"
              helperText="Comisión anual típica de un fondo indexado o ETF global (0,12 %)."
              value={Number((params.lowFeeRate * 100).toFixed(2))}
              min={0}
              max={1.5}
              step={0.01}
              unit="%"
              decimals={2}
              accent="emerald"
              onChange={(value) =>
                setParams((prev) => ({ ...prev, lowFeeRate: value / 100 }))
              }
            />
          </div>
        </div>
      </section>

      {/* Panel derecho: Hero KPI + Gráfico + CTA */}
      <div className="space-y-5 lg:col-span-7 xl:col-span-8">
        {/* Hero KPI */}
        <section
          aria-live="polite"
          className={`relative overflow-hidden rounded-2xl border p-6 sm:p-7 ${
            isHigherCurrentFee
              ? "border-red-200/90 bg-gradient-to-br from-red-50/90 via-red-50/40 to-white"
              : "border-emerald-200/90 bg-gradient-to-br from-emerald-50/90 via-emerald-50/40 to-white"
          }`}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <div
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                  isHigherCurrentFee
                    ? "bg-red-100/80 text-red-700"
                    : "bg-emerald-100/80 text-emerald-700"
                }`}
              >
                {isHigherCurrentFee ? (
                  <>
                    <TrendingDown className="h-3.5 w-3.5" />
                    Impacto acumulado en {params.years}{" "}
                    {params.years === 1 ? "año" : "años"}
                  </>
                ) : (
                  <>
                    <TrendingUp className="h-3.5 w-3.5" />
                    Comparativa invertida
                  </>
                )}
              </div>

              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl leading-tight">
                {isHigherCurrentFee ? (
                  <>
                    Estás dejando de ganar{" "}
                    <span className="text-red-600 tabular-nums">
                      {formatEUR(result.totalLostToFees)}
                    </span>{" "}
                    en comisiones
                  </>
                ) : (
                  <>
                    Tu fondo actual ahorra{" "}
                    <span className="text-emerald-600 tabular-nums">
                      {formatEUR(Math.abs(result.totalLostToFees))}
                    </span>{" "}
                    frente al otro
                  </>
                )}
              </h2>

              <p className="text-sm text-slate-600 sm:text-[15px] tabular-nums">
                Indexado:{" "}
                <span className="font-semibold text-emerald-700">
                  {formatEUR(result.finalLowFee)}
                </span>{" "}
                <span className="mx-1.5 text-slate-300">vs</span>
                Fondo caro:{" "}
                <span className="font-semibold text-slate-900">
                  {formatEUR(result.finalHighFee)}
                </span>
              </p>
            </div>

            {isHigherCurrentFee && result.totalLostToFees > 0 && (
              <div className="shrink-0 rounded-xl border border-red-200/70 bg-white/85 px-4 py-3 text-left sm:text-right shadow-xs">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  Pérdida relativa
                </p>
                <p className="mt-0.5 text-xl font-bold text-red-600 tabular-nums">
                  −{formatPercent(lostPercentOfFinal, { decimals: 1 })}
                </p>
                {equivalentMonths > 0 && (
                  <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                    ≈ {equivalentMonths}{" "}
                    {equivalentMonths === 1 ? "mes" : "meses"} de aportes
                  </p>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Tarjetas KPI de apoyo */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Wallet className="h-3.5 w-3.5 text-slate-400" />
              Total aportado
            </div>
            <p className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 tabular-nums">
              {formatEUR(result.totalContributed)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
              Inicial + {params.years * 12} aportaciones
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200/80 bg-white p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              Indexado ({formatPercent(params.lowFeeRate * 100, { decimals: 2 })})
            </div>
            <p className="mt-1.5 text-xl font-bold tracking-tight text-emerald-700 tabular-nums">
              {formatEUR(result.finalLowFee)}
            </p>
            <p className="mt-0.5 text-[11px] text-emerald-600/80 tabular-nums">
              Ganancia:{" "}
              {formatEUR(result.finalLowFee - result.totalContributed, {
                showSign: true,
              })}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <span className="h-2 w-2 rounded-full bg-red-600" />
              Fondo caro ({formatPercent(params.highFeeRate * 100, { decimals: 2 })})
            </div>
            <p className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 tabular-nums">
              {formatEUR(result.finalHighFee)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
              Ganancia:{" "}
              {formatEUR(result.finalHighFee - result.totalContributed, {
                showSign: true,
              })}
            </p>
          </div>
        </div>

        {/* Gráfico interactivo Recharts */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Evolución del patrimonio año a año
              </h3>
              <p className="text-xs text-slate-500">
                Cálculo mensual compuesto con la misma rentabilidad bruta (
                {formatPercent(params.expectedAnnualReturn * 100, {
                  decimals: 2,
                })}{" "}
                anual).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                Indexado
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
                Fondo caro
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3.5 border-t-2 border-dashed border-slate-400" />
                Aportado
              </span>
            </div>
          </div>

          <div className="h-[300px] w-full sm:h-[340px]">
            {isClient ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={result.yearlyData}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="lowFeeGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0.01} />
                    </linearGradient>
                    <linearGradient
                      id="highFeeGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="5%" stopColor="#DC2626" stopOpacity={0.12} />
                      <stop offset="95%" stopColor="#DC2626" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#F1F5F9"
                  />

                  <XAxis
                    dataKey="year"
                    tickLine={false}
                    axisLine={{ stroke: "#E2E8F0" }}
                    tick={{ fill: "#64748B", fontSize: 12 }}
                    tickFormatter={(value: number) =>
                      value === 0 ? "0" : `Año ${value}`
                    }
                    minTickGap={28}
                  />

                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={68}
                    tick={{ fill: "#64748B", fontSize: 11 }}
                    tickFormatter={(value: number) => formatCompactEUR(value)}
                  />

                  <Tooltip
                    content={<FeeChartTooltip />}
                    cursor={{ stroke: "#CBD5E1", strokeDasharray: "4 4" }}
                  />

                  <Area
                    type="monotone"
                    dataKey="balanceLowFee"
                    name="Fondo indexado"
                    stroke="#059669"
                    strokeWidth={2.5}
                    fill="url(#lowFeeGradient)"
                    activeDot={{ r: 5, strokeWidth: 2, stroke: "#FFFFFF" }}
                  />

                  <Area
                    type="monotone"
                    dataKey="balanceHighFee"
                    name="Fondo bancario"
                    stroke="#DC2626"
                    strokeWidth={2}
                    fill="url(#highFeeGradient)"
                    activeDot={{ r: 4.5, strokeWidth: 2, stroke: "#FFFFFF" }}
                  />

                  <Area
                    type="monotone"
                    dataKey="totalContributed"
                    name="Total aportado"
                    stroke="#94A3B8"
                    strokeWidth={1.75}
                    strokeDasharray="5 5"
                    fill="transparent"
                    activeDot={{ r: 4, strokeWidth: 2, stroke: "#FFFFFF" }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full animate-pulse rounded-xl bg-slate-100/80" />
            )}
          </div>
        </section>

        {/* CTA sutil hacia Pestaña 2 */}
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center">
          <p className="text-sm text-slate-600">
            Deja el Excel a un lado y reparte tu aportación mensual en segundos
            sin vender participaciones.
          </p>
          <button
            type="button"
            onClick={onGoToPortfolio}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-white shadow-xs transition-all hover:bg-slate-800 active:scale-[0.99] cursor-pointer"
          >
            ¿Ya tienes fondos? Calcula tu próximo aporte mensual
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* Nota sutil de transparencia */}
        <p className="text-center text-xs text-slate-500 sm:text-left">
          Estimaciones matemáticas y educativas basadas en tus propios datos. No
          constituye asesoramiento financiero.
        </p>
      </div>
    </div>
  );
}
