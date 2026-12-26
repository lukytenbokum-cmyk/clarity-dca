"use client";

import { useId, useState } from "react";
import { formatNumber, parseLocaleNumber } from "@/utils/formatters";

interface SliderControlProps {
  label: string;
  helperText?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  unitSingular?: string;
  decimals?: number;
  accent?: "slate" | "emerald" | "red";
  onChange: (nextValue: number) => void;
}

export function SliderControl({
  label,
  helperText,
  value,
  min,
  max,
  step,
  unit,
  unitSingular,
  decimals = 0,
  accent = "slate",
  onChange,
}: SliderControlProps) {
  const inputId = useId();
  const [draft, setDraft] = useState<string>("");
  const [isFocused, setIsFocused] = useState(false);

  const clampedForSlider = Math.min(max, Math.max(min, value));
  const percent =
    max > min ? ((clampedForSlider - min) / (max - min)) * 100 : 0;

  const trackColor =
    accent === "emerald"
      ? "#059669"
      : accent === "red"
        ? "#DC2626"
        : "#0F172A";

  const accentClass =
    accent === "emerald"
      ? "accent-emerald"
      : accent === "red"
        ? "accent-red"
        : "";

  const handleTextChange = (raw: string) => {
    setDraft(raw);
    const cleaned = raw.trim();
    if (cleaned === "" || cleaned === "," || cleaned === ".") {
      return;
    }
    const parsed = parseLocaleNumber(cleaned);
    if (Number.isFinite(parsed)) {
      const clamped = Math.min(max, Math.max(min, parsed));
      onChange(clamped);
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    const parsed = parseLocaleNumber(draft);
    const clamped = Math.min(max, Math.max(min, parsed));
    onChange(clamped);
  };

  const displayUnit = value === 1 && unitSingular ? unitSingular : unit;
  const minUnit = min === 1 && unitSingular ? unitSingular : unit;
  const maxUnit = max === 1 && unitSingular ? unitSingular : unit;

  return (
    <div className="space-y-2.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <label
            htmlFor={inputId}
            className="block text-sm font-medium text-slate-900 leading-snug"
          >
            {label}
          </label>
          {helperText && (
            <p className="mt-0.5 text-xs text-slate-500 leading-normal">
              {helperText}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 transition-colors hover:border-slate-300 focus-within:border-slate-900 focus-within:bg-white focus-within:ring-2 focus-within:ring-slate-900/10">
          <input
            id={inputId}
            type="text"
            inputMode="decimal"
            value={isFocused ? draft : formatNumber(value, decimals)}
            onFocus={(e) => {
              setIsFocused(true);
              setDraft(
                decimals > 0
                  ? value.toFixed(decimals).replace(".", ",")
                  : String(Math.round(value))
              );
              e.currentTarget.select();
            }}
            onChange={(e) => handleTextChange(e.target.value)}
            onBlur={handleBlur}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.currentTarget.blur();
              }
            }}
            aria-label={label}
            className="w-16 bg-transparent text-right text-sm font-semibold text-slate-900 tabular-nums focus:outline-none"
          />
          <span className="shrink-0 whitespace-nowrap text-xs font-medium text-slate-500 select-none">
            {displayUnit}
          </span>
        </div>
      </div>

      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={clampedForSlider}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={`Control deslizante de ${label}`}
        className={`clarity-slider ${accentClass}`}
        style={{
          background: `linear-gradient(to right, ${trackColor} 0%, ${trackColor} ${percent}%, #E2E8F0 ${percent}%, #E2E8F0 100%)`,
        }}
      />

      <div className="flex justify-between text-[11px] font-medium text-slate-400 tabular-nums">
        <span>
          {formatNumber(min, decimals)} {minUnit}
        </span>
        <span>
          {formatNumber(max, decimals)} {maxUnit}
        </span>
      </div>
    </div>
  );
}
