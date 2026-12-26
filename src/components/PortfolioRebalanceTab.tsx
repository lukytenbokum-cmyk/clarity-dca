"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  calculateDcaRebalance,
  calculateWeightedTer,
  DEFAULT_MONTHLY_CONTRIBUTION,
  DEFAULT_PORTFOLIO_ASSETS,
  sumTargetWeights,
  type Asset,
} from "@/utils/rebalanceCalculator";
import {
  formatEUR,
  formatNumber,
  formatPercent,
  parseLocaleNumber,
} from "@/utils/formatters";
import {
  clearPortfolioStorage,
  loadPortfolioFromStorage,
  parsePortfolioPayload,
  savePortfolioToStorage,
  triggerJsonDownload,
} from "@/utils/storage";

interface PortfolioFeedback {
  type: "success" | "error";
  message: string;
}

interface AllocationTooltipProps {
  active?: boolean;
  payload?: Array<{
    name: string;
    value: number;
    color: string;
    payload?: {
      fullName?: string;
    };
  }>;
  label?: string;
}

const emptySubscribe = () => () => {};

function shortenChartLabel(rawName: string, maxLength = 14): string {
  const trimmed = rawName.trim();
  if (!trimmed) return "Sin nombre";
  if (trimmed.length <= maxLength) return trimmed;

  const words = trimmed.split(/\s+/);
  let result = "";
  for (const word of words) {
    const candidate = result ? `${result} ${word}` : word;
    if (candidate.length <= maxLength) {
      result = candidate;
    } else {
      break;
    }
  }
  if (result.length > 0) return result;
  return `${trimmed.slice(0, maxLength - 2)}…`;
}

function AllocationTooltip({ active, payload, label }: AllocationTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const fullName = payload[0]?.payload?.fullName || label;

  return (
    <div className="min-w-[190px] rounded-xl border border-slate-200 bg-white/95 p-3 shadow-lg shadow-slate-900/5 backdrop-blur-sm">
      <p className="mb-2 border-b border-slate-100 pb-1.5 text-xs font-semibold text-slate-900">
        {fullName}
      </p>
      <div className="space-y-1.5 text-xs">
        {payload.map((entry) => (
          <div
            key={entry.name}
            className="flex items-center justify-between gap-4"
          >
            <span className="flex items-center gap-1.5 text-slate-600">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-semibold text-slate-900 tabular-nums">
              {formatPercent(entry.value, { decimals: 1 })}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function LocaleNumericCell({
  value,
  decimals = 0,
  suffix,
  ariaLabel,
  onCommit,
  min = 0,
  max,
  className = "",
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  ariaLabel: string;
  onCommit: (next: number) => void;
  min?: number;
  max?: number;
  className?: string;
}) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState("");

  const clamp = (n: number) => {
    let out = Math.max(min, n);
    if (max !== undefined) out = Math.min(max, out);
    return out;
  };

  return (
    <div className={`relative flex items-center ${className}`}>
      <input
        type="text"
        inputMode="decimal"
        aria-label={ariaLabel}
        value={focused ? draft : formatNumber(value, decimals)}
        onFocus={(e) => {
          setFocused(true);
          setDraft(
            decimals > 0
              ? value.toFixed(decimals).replace(".", ",")
              : String(Math.round(value * 100) / 100).replace(".", ",")
          );
          e.currentTarget.select();
        }}
        onChange={(e) => {
          const raw = e.target.value;
          setDraft(raw);
          if (raw.trim() === "" || raw.trim() === "," || raw.trim() === ".") {
            return;
          }
          const parsed = parseLocaleNumber(raw);
          if (Number.isFinite(parsed)) {
            onCommit(clamp(parsed));
          }
        }}
        onBlur={() => {
          setFocused(false);
          onCommit(clamp(parseLocaleNumber(draft)));
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.currentTarget.blur();
          }
        }}
        className={`w-full rounded-lg border border-slate-200 bg-slate-50/60 py-1.5 pl-2.5 text-right text-sm font-medium text-slate-900 tabular-nums transition-colors hover:border-slate-300 focus:border-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 ${
          suffix ? "pr-6" : "pr-2.5"
        }`}
      />
      {suffix && (
        <span className="pointer-events-none absolute right-2 text-xs font-medium text-slate-400 select-none">
          {suffix}
        </span>
      )}
    </div>
  );
}

function createInitialPortfolio(): {
  assets: Asset[];
  monthlyContribution: number;
} {
  const stored = loadPortfolioFromStorage();
  if (stored) {
    return {
      assets: stored.assets,
      monthlyContribution: stored.monthlyContribution,
    };
  }
  return {
    assets: DEFAULT_PORTFOLIO_ASSETS,
    monthlyContribution: DEFAULT_MONTHLY_CONTRIBUTION,
  };
}

function PortfolioRebalanceContent() {
  const [initial] = useState(createInitialPortfolio);
  const [assets, setAssets] = useState<Asset[]>(initial.assets);
  const [monthlyContribution, setMonthlyContribution] = useState<number>(
    initial.monthlyContribution
  );
  const [contributionFocused, setContributionFocused] = useState(false);
  const [contributionDraft, setContributionDraft] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [feedback, setFeedback] = useState<PortfolioFeedback | null>(null);
  const [lastSavedLabel, setLastSavedLabel] = useState<string>(
    "Guardado automáticamente en tu navegador"
  );
  const [highlightedAssetId, setHighlightedAssetId] = useState<string | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const rowRefs = useRef<Map<string, HTMLElement>>(new Map());
  const nameInputRefs = useRef<Map<string, HTMLInputElement>>(new Map());
  const pendingFocusIdRef = useRef<string | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const targetId = pendingFocusIdRef.current;
    if (!targetId) return;
    pendingFocusIdRef.current = null;

    const frameId = window.requestAnimationFrame(() => {
      const rowEl = rowRefs.current.get(targetId);
      const inputEl = nameInputRefs.current.get(targetId);
      rowEl?.scrollIntoView({ behavior: "smooth", block: "center" });
      inputEl?.focus({ preventScroll: true });
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [assets]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const persistState = (nextAssets: Asset[], nextContribution: number) => {
    const now = new Date();
    savePortfolioToStorage({
      version: 1,
      updatedAt: now.toISOString(),
      monthlyContribution: nextContribution,
      assets: nextAssets,
    });
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    setLastSavedLabel(`Guardado en local · ${hh}:${mm}`);
  };

  const updateAssets = (nextAssets: Asset[]) => {
    setAssets(nextAssets);
    persistState(nextAssets, monthlyContribution);
  };

  const updateContribution = (nextContribution: number) => {
    const safe = Math.max(0, nextContribution);
    setMonthlyContribution(safe);
    persistState(assets, safe);
  };

  const handleAssetFieldChange = <K extends keyof Asset>(
    id: string,
    field: K,
    value: Asset[K]
  ) => {
    const nextAssets = assets.map((asset) =>
      asset.id === id ? { ...asset, [field]: value } : asset
    );
    updateAssets(nextAssets);
  };

  const handleAddAsset = () => {
    const newId = `asset-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const nextAssets: Asset[] = [
      ...assets,
      {
        id: newId,
        name: "",
        currentValue: 0,
        targetWeight: 0,
        feeTer: 0.15,
      },
    ];
    pendingFocusIdRef.current = newId;
    updateAssets(nextAssets);
    setConfirmReset(false);
    setHighlightedAssetId(newId);
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedAssetId(null);
      highlightTimerRef.current = null;
    }, 1500);
    setFeedback({
      type: "success",
      message:
        "Nuevo activo añadido al final de tu cartera. Escribe su nombre, valor actual y peso objetivo.",
    });
  };

  const handleDeleteAsset = (id: string) => {
    const nextAssets = assets.filter((asset) => asset.id !== id);
    updateAssets(nextAssets);
    setFeedback({
      type: "success",
      message: "Fondo eliminado de tu cartera local.",
    });
  };

  const handleExportJson = () => {
    triggerJsonDownload({
      version: 1,
      updatedAt: new Date().toISOString(),
      monthlyContribution,
      assets,
    });
    setFeedback({
      type: "success",
      message: "Copia de seguridad descargada en formato JSON.",
    });
  };

  const handleImportFile = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const validated = parsePortfolioPayload(parsed);

      if (!validated) {
        setFeedback({
          type: "error",
          message:
            "El archivo JSON no tiene el formato esperado de ClarityDCA.",
        });
        return;
      }

      setAssets(validated.assets);
      setMonthlyContribution(validated.monthlyContribution);
      persistState(validated.assets, validated.monthlyContribution);
      setConfirmReset(false);
      setFeedback({
        type: "success",
        message: `Cartera importada (${validated.assets.length} fondos).`,
      });
    } catch {
      setFeedback({
        type: "error",
        message:
          "No se pudo leer el archivo JSON. Comprueba que esté bien formado.",
      });
    }
  };

  const handleResetExample = () => {
    clearPortfolioStorage();
    setAssets(DEFAULT_PORTFOLIO_ASSETS);
    setMonthlyContribution(DEFAULT_MONTHLY_CONTRIBUTION);
    persistState(DEFAULT_PORTFOLIO_ASSETS, DEFAULT_MONTHLY_CONTRIBUTION);
    setConfirmReset(false);
    setFeedback({
      type: "success",
      message: "Se ha restablecido la cartera de ejemplo inicial.",
    });
  };

  const results = useMemo(
    () => calculateDcaRebalance(assets, monthlyContribution),
    [assets, monthlyContribution]
  );

  const resultsById = useMemo(
    () => new Map(results.map((item) => [item.id, item])),
    [results]
  );

  const currentTotal = useMemo(
    () => assets.reduce((sum, asset) => sum + Math.max(0, asset.currentValue), 0),
    [assets]
  );

  const futureTotal = currentTotal + Math.max(0, monthlyContribution);
  const totalTargetWeight = useMemo(() => sumTargetWeights(assets), [assets]);
  const weightDiff = Math.round((100 - totalTargetWeight) * 100) / 100;
  const isWeightValid = Math.abs(weightDiff) <= 0.01;
  const weightedTer = useMemo(() => calculateWeightedTer(assets), [assets]);
  const annualFeeEstimate =
    weightedTer !== null ? (currentTotal * weightedTer) / 100 : null;

  const chartData = useMemo(
    () =>
      results.map((item) => {
        const fullName = item.name.trim() || "Sin nombre";
        return {
          id: item.id,
          shortName: shortenChartLabel(fullName, 14),
          fullName,
          "Actual": item.currentWeight,
          "Tras aporte": item.newWeight,
          "Objetivo": item.targetWeight,
        };
      }),
    [results]
  );

  const chartLabelById = useMemo(
    () => new Map(chartData.map((d) => [d.id, d.shortName])),
    [chartData]
  );

  const quickAmounts = [200, 300, 500, 1000];

  return (
    <div className="space-y-6">
      {/* Cabecera de control: Aporte mensual + Utilidades */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-lg space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="monthly-dca-input"
                className="text-base font-semibold tracking-tight text-slate-900"
              >
                ¿Cuánto dinero vas a aportar este mes? (€)
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex items-center">
                <input
                  id="monthly-dca-input"
                  type="text"
                  inputMode="decimal"
                  value={
                    contributionFocused
                      ? contributionDraft
                      : formatNumber(monthlyContribution, 0)
                  }
                  onFocus={(e) => {
                    setContributionFocused(true);
                    setContributionDraft(
                      String(Math.round(monthlyContribution * 100) / 100).replace(
                        ".",
                        ","
                      )
                    );
                    e.currentTarget.select();
                  }}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setContributionDraft(raw);
                    if (
                      raw.trim() === "" ||
                      raw.trim() === "," ||
                      raw.trim() === "."
                    ) {
                      return;
                    }
                    const parsed = parseLocaleNumber(raw);
                    if (Number.isFinite(parsed)) {
                      updateContribution(parsed);
                    }
                  }}
                  onBlur={() => {
                    setContributionFocused(false);
                    updateContribution(parseLocaleNumber(contributionDraft));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.currentTarget.blur();
                    }
                  }}
                  className="w-40 rounded-xl border border-slate-300 bg-slate-50/60 py-2.5 pl-4 pr-9 text-right text-2xl font-bold tracking-tight text-slate-900 tabular-nums transition-colors hover:border-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-600/10"
                />
                <span className="pointer-events-none absolute right-3.5 text-lg font-semibold text-slate-400 select-none">
                  €
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {quickAmounts.map((amount) => {
                  const isActive = Math.abs(monthlyContribution - amount) < 0.01;
                  return (
                    <button
                      key={amount}
                      type="button"
                      onClick={() => updateContribution(amount)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                        isActive
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      {formatEUR(amount)}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              {lastSavedLabel}
            </p>
          </div>

          {/* Botones de utilidad */}
          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            <button
              type="button"
              onClick={handleAddAsset}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Añadir fondo
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" />
              Exportar copia (JSON)
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5 text-slate-500" />
              Importar JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
              aria-label="Importar archivo JSON de cartera"
            />

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restablecer datos
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs">
                <span className="font-medium text-red-700">¿Restablecer?</span>
                <button
                  type="button"
                  onClick={handleResetExample}
                  className="rounded-md bg-red-600 px-2 py-0.5 font-semibold text-white hover:bg-red-700 cursor-pointer"
                >
                  Sí
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-md bg-white px-2 py-0.5 font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  No
                </button>
              </div>
            )}
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className={`mt-4 flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              feedback.type === "success"
                ? "border-emerald-200 bg-emerald-50/80 text-emerald-800"
                : "border-red-200 bg-red-50/80 text-red-800"
            }`}
          >
            <span className="flex items-center gap-2">
              {feedback.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
              )}
              {feedback.message}
            </span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-current opacity-60 hover:opacity-100 cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        )}
      </section>

      {/* Alerta ámbar si suma de % objetivo != 100% */}
      {!isWeightValid && assets.length > 0 && (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <span className="font-semibold">
                Los pesos objetivo suman{" "}
                <span className="tabular-nums">
                  {formatPercent(totalTargetWeight, { decimals: 1 })}
                </span>
                .
              </span>{" "}
              {weightDiff > 0 ? (
                <span>
                  Te falta asignar un{" "}
                  <strong className="tabular-nums">
                    {formatPercent(weightDiff, { decimals: 1 })}
                  </strong>{" "}
                  para llegar al 100 %.
                </span>
              ) : (
                <span>
                  Te sobra un{" "}
                  <strong className="tabular-nums">
                    {formatPercent(Math.abs(weightDiff), { decimals: 1 })}
                  </strong>{" "}
                  por encima del 100 %.
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* KPIs resumen de cartera */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Valor actual</p>
          <p className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-2xl">
            {formatEUR(currentTotal)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {assets.length} {assets.length === 1 ? "fondo" : "fondos"} en cartera
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200/80 bg-white p-4">
          <p className="text-xs font-medium text-emerald-700">
            Aporte recomendado
          </p>
          <p className="mt-1.5 text-xl font-bold tracking-tight text-emerald-700 tabular-nums sm:text-2xl">
            {formatEUR(monthlyContribution, { showSign: true })}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-600/80">
            Reequilibrio sin vender
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            Valor tras el aporte
          </p>
          <p className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-2xl">
            {formatEUR(futureTotal)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
            Pesos:{" "}
            <span
              className={
                isWeightValid
                  ? "font-medium text-emerald-600"
                  : "font-medium text-amber-600"
              }
            >
              {formatPercent(totalTargetWeight, { decimals: 0 })}
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            Comisión media anual
          </p>
          <p className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-2xl">
            {weightedTer !== null
              ? formatPercent(weightedTer, { decimals: 2 })
              : "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
            {annualFeeEstimate !== null
              ? `Antes llamada TER · ≈ ${formatEUR(annualFeeEstimate, { decimals: 2 })}/año`
              : "Antes llamada TER · añádela en cada fondo"}
          </p>
        </div>
      </div>

      {/* Lista / Tabla de fondos */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-slate-900">
              ¿Cómo repartir tu dinero este mes?
            </h2>
            <p className="text-xs text-slate-500">
              Añade cualquier fondo, ETF o activo manual y edita sus nombres o
              importes directamente. El cálculo y el guardado son instantáneos.
            </p>
          </div>
          <div className="hidden items-center gap-3 text-[11px] font-medium text-slate-500 sm:flex">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-slate-400" />
              Actual
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Tras compra
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-0.5 bg-slate-900" />
              Objetivo
            </span>
          </div>
        </div>

        {assets.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              Tu cartera aún no tiene fondos.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Añade cualquier fondo, ETF o activo manual, o restablece el
              ejemplo inicial.
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleAddAsset}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Añadir fondo
              </button>
              <button
                type="button"
                onClick={handleResetExample}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cargar ejemplo
              </button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {/* Encabezados solo en escritorio */}
            <div className="hidden grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,0.95fr)_minmax(0,1.05fr)_minmax(0,1.65fr)_auto] gap-4 bg-slate-50/70 px-6 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 lg:grid">
              <div>Fondo / ETF</div>
              <div className="text-right">Valor actual</div>
              <div className="text-right">Comisión anual</div>
              <div className="text-right">% Obj. / Actual</div>
              <div className="text-right">Comprar este mes</div>
              <div className="w-8 text-right">Acción</div>
            </div>

            {assets.map((asset) => {
              const row = resultsById.get(asset.id);
              const currentWeight = row?.currentWeight ?? 0;
              const newWeight = row?.newWeight ?? 0;
              const recommendedBuy = row?.recommendedBuy ?? 0;
              const barScale = Math.max(
                100,
                currentWeight,
                newWeight,
                asset.targetWeight
              );
              const currentBarWidth = (currentWeight / barScale) * 100;
              const newBarWidth = (newWeight / barScale) * 100;
              const targetMarkerLeft = Math.min(
                100,
                (asset.targetWeight / barScale) * 100
              );
              const isHighlighted = highlightedAssetId === asset.id;
              const displayName = asset.name.trim() || "nuevo activo";

              return (
                <article
                  key={asset.id}
                  ref={(el) => {
                    if (el) {
                      rowRefs.current.set(asset.id, el);
                    } else {
                      rowRefs.current.delete(asset.id);
                    }
                  }}
                  className={`scroll-mt-32 px-4 py-4 transition-all duration-500 sm:px-6 ${
                    isHighlighted
                      ? "bg-emerald-50/70 ring-2 ring-inset ring-emerald-500/60"
                      : "hover:bg-slate-50/50"
                  }`}
                >
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,0.95fr)_minmax(0,1.05fr)_minmax(0,1.65fr)_auto] lg:items-center">
                    {/* Nombre */}
                    <div>
                      <label className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-slate-400 lg:hidden">
                        Nombre del fondo, ETF o activo
                      </label>
                      <div className="group relative flex items-center">
                        <input
                          ref={(el) => {
                            if (el) {
                              nameInputRefs.current.set(asset.id, el);
                            } else {
                              nameInputRefs.current.delete(asset.id);
                            }
                          }}
                          type="text"
                          value={asset.name}
                          onChange={(e) =>
                            handleAssetFieldChange(
                              asset.id,
                              "name",
                              e.target.value
                            )
                          }
                          aria-label={
                            asset.name.trim()
                              ? `Nombre del activo ${asset.name}`
                              : "Nombre del nuevo fondo, ETF o activo"
                          }
                          placeholder="Escribe el nombre del fondo..."
                          className={`w-full rounded-lg border py-1.5 pl-2.5 pr-7 text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
                            isHighlighted
                              ? "border-emerald-400 bg-white focus:border-emerald-600 focus:ring-emerald-600/20"
                              : "border-slate-200/80 bg-slate-50/50 hover:border-slate-300 hover:bg-slate-100/70 focus:border-slate-900 focus:ring-slate-900/10"
                          }`}
                        />
                        <Pencil
                          aria-hidden="true"
                          className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-slate-400 transition-colors group-hover:text-slate-600 group-focus-within:text-slate-800"
                        />
                      </div>
                      {isHighlighted && (
                        <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                          <CheckCircle2 className="h-3 w-3 shrink-0" />
                          Nuevo activo añadido · escribe su nombre aquí
                        </p>
                      )}
                    </div>

                    {/* Valor actual + Comisión anual + % Objetivo en móvil en fila */}
                    <div className="grid grid-cols-3 gap-2.5 lg:contents">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-500 lg:hidden">
                          Actual (€)
                        </label>
                        <LocaleNumericCell
                          value={asset.currentValue}
                          decimals={0}
                          suffix="€"
                          ariaLabel={`Valor actual de ${displayName}`}
                          onCommit={(next) =>
                            handleAssetFieldChange(
                              asset.id,
                              "currentValue",
                              next
                            )
                          }
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-500 lg:hidden">
                          Comisión anual (%)
                        </label>
                        <LocaleNumericCell
                          value={asset.feeTer ?? 0}
                          decimals={2}
                          suffix="%"
                          max={5}
                          ariaLabel={`Comisión anual de ${displayName}`}
                          onCommit={(next) =>
                            handleAssetFieldChange(asset.id, "feeTer", next)
                          }
                        />
                      </div>

                      <div className="lg:flex lg:flex-col lg:items-end lg:gap-1">
                        <label className="mb-1 block text-[11px] font-medium text-slate-500 lg:hidden">
                          Objetivo (%)
                        </label>
                        <LocaleNumericCell
                          value={asset.targetWeight}
                          decimals={1}
                          suffix="%"
                          max={100}
                          ariaLabel={`Peso objetivo de ${displayName}`}
                          onCommit={(next) =>
                            handleAssetFieldChange(
                              asset.id,
                              "targetWeight",
                              next
                            )
                          }
                          className="w-full lg:w-24"
                        />
                        <span className="hidden text-[11px] text-slate-500 tabular-nums lg:inline">
                          Actual: {formatPercent(currentWeight, { decimals: 1 })}
                        </span>
                      </div>
                    </div>

                    {/* Comprar este mes (destacado verde) */}
                    <div className="flex items-center justify-between gap-3 rounded-xl bg-emerald-50/70 px-3.5 py-2.5 lg:justify-end lg:rounded-none lg:bg-transparent lg:p-0">
                      <span className="text-xs font-medium text-slate-600 lg:hidden">
                        Comprar este mes
                      </span>
                      <div className="text-right">
                        {recommendedBuy > 0 ? (
                          <div className="inline-flex items-center rounded-lg border border-emerald-200/80 bg-emerald-50 px-3 py-1.5 text-sm font-bold text-emerald-700 tabular-nums">
                            Comprar este mes:{" "}
                            <span className="ml-1">
                              {formatEUR(recommendedBuy, {
                                decimals: Number.isInteger(recommendedBuy)
                                  ? 0
                                  : 2,
                                showSign: true,
                              })}
                            </span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-500 tabular-nums">
                            0 € (en o sobre objetivo)
                          </span>
                        )}
                        <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                          Tras compra:{" "}
                          <span className="font-semibold text-slate-700">
                            {formatPercent(newWeight, { decimals: 1 })}
                          </span>
                          {row && Math.abs(row.diffFromTarget) > 0.1 && (
                            <span className="ml-1 text-slate-400">
                              (
                              {formatPercent(row.diffFromTarget, {
                                decimals: 1,
                                showSign: true,
                              })}
                              )
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    {/* Eliminar */}
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleDeleteAsset(asset.id)}
                        aria-label={`Eliminar ${displayName}`}
                        title="Eliminar activo"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Barra visual de progreso: Actual vs Nuevo tras compra vs Objetivo */}
                  <div className="mt-3.5 space-y-1.5">
                    <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      {/* Peso nuevo (tras compra) en esmeralda suave */}
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-emerald-500/85 transition-all duration-300"
                        style={{ width: `${Math.max(0, newBarWidth)}%` }}
                      />
                      {/* Peso actual en pizarra */}
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-slate-400 transition-all duration-300"
                        style={{
                          width: `${Math.max(
                            0,
                            Math.min(currentBarWidth, newBarWidth)
                          )}%`,
                        }}
                      />
                      {/* Si bajó ligeramente de peso relativo al crecer otros fondos */}
                      {currentBarWidth > newBarWidth && (
                        <div
                          className="absolute inset-y-0 rounded-full bg-amber-300/80 transition-all duration-300"
                          style={{
                            left: `${newBarWidth}%`,
                            width: `${currentBarWidth - newBarWidth}%`,
                          }}
                        />
                      )}
                      {/* Marcador vertical del objetivo */}
                      <div
                        className="absolute inset-y-0 w-0.5 bg-slate-900 shadow-[0_0_0_1px_#ffffff]"
                        style={{ left: `calc(${targetMarkerLeft}% - 1px)` }}
                        title={`Objetivo: ${formatPercent(asset.targetWeight, { decimals: 1 })}`}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 tabular-nums">
                      <span>
                        Actual:{" "}
                        <strong className="font-medium text-slate-700">
                          {formatPercent(currentWeight, { decimals: 1 })}
                        </strong>{" "}
                        → Nuevo:{" "}
                        <strong className="font-medium text-emerald-700">
                          {formatPercent(newWeight, { decimals: 1 })}
                        </strong>
                      </span>
                      <span>
                        Objetivo:{" "}
                        <strong className="font-semibold text-slate-900">
                          {formatPercent(asset.targetWeight, { decimals: 1 })}
                        </strong>
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}

            {/* Acceso rápido inferior para añadir cualquier activo manual */}
            <div className="bg-slate-50/40 px-4 py-3 sm:px-6">
              <button
                type="button"
                onClick={handleAddAsset}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-600 transition-colors hover:border-emerald-400 hover:bg-emerald-50/40 hover:text-emerald-700 sm:w-auto cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Añadir otro fondo, ETF o activo manual
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Gráfico comparativo de asignación */}
      {assets.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Equilibrio de tu cartera: Actual vs Tras el aporte vs Objetivo
              </h3>
              <p className="text-xs text-slate-500">
                Comprueba de un vistazo cómo el aporte mensual reduce las
                desviaciones sin pasar por Hacienda.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-slate-300" />
                Actual
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" />
                Tras aporte
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-slate-900" />
                Objetivo
              </span>
            </div>
          </div>

          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                barGap={4}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#F1F5F9"
                />
                <XAxis
                  dataKey="id"
                  interval={0}
                  tickLine={false}
                  axisLine={{ stroke: "#E2E8F0" }}
                  tick={{ fill: "#475569", fontSize: 12 }}
                  tickFormatter={(id: string) => chartLabelById.get(id) ?? id}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#64748B", fontSize: 11 }}
                  tickFormatter={(value: number) => `${value}%`}
                />
                <Tooltip
                  content={<AllocationTooltip />}
                  cursor={{ fill: "#F8FAFC" }}
                />
                <Bar
                  dataKey="Actual"
                  fill="#CBD5E1"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="Tras aporte"
                  fill="#059669"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="Objetivo"
                  fill="#0F172A"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Banner discreto Plan Pro */}
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-600">
            <FileSpreadsheet className="h-4 w-4" />
          </div>
          <p className="text-sm text-slate-600">
            <span className="font-semibold text-slate-900">
              Próximamente (Plan Pro):
            </span>{" "}
            Importar CSV directo desde MyInvestor, Trade Republic o DEGIRO en
            local.
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 border border-slate-200">
          <Sparkles className="h-3 w-3 text-emerald-600" />
          En hoja de ruta
        </span>
      </div>

      {/* Nota sutil de transparencia */}
      <p className="text-center text-xs text-slate-500">
        Estimaciones matemáticas y educativas basadas en tus propios datos. No
        constituye asesoramiento financiero.
      </p>
    </div>
  );
}

export function PortfolioRebalanceTab() {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!isClient) {
    return (
      <div className="space-y-4">
        <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
          <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
          <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
          <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
        </div>
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  return <PortfolioRebalanceContent />;
}
