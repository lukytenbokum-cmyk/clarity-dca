"use client";

import { useState } from "react";
import {
  Calculator,
  LineChart,
  Lock,
  Mail,
  PieChart,
} from "lucide-react";
import { FeeSimulatorTab } from "./FeeSimulatorTab";
import { PortfolioRebalanceTab } from "./PortfolioRebalanceTab";
import { NewsletterTab } from "./NewsletterTab";

type ActiveTab = "simulator" | "portfolio" | "newsletter";

interface TabItem {
  id: ActiveTab;
  label: string;
  shortLabel: string;
  icon: typeof Calculator;
}

const TABS: TabItem[] = [
  {
    id: "simulator",
    label: "Simulador de Comisiones",
    shortLabel: "Comisiones",
    icon: Calculator,
  },
  {
    id: "portfolio",
    label: "Mi Cartera y Equilibrio",
    shortLabel: "Mi Cartera",
    icon: PieChart,
  },
  {
    id: "newsletter",
    label: "El mercado en 3 min",
    shortLabel: "Newsletter",
    icon: Mail,
  },
];

export function AppShell() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("simulator");

  return (
    <div className="flex min-h-screen flex-col">
      {/* Cabecera minimalista fija */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:gap-4 sm:px-6">
          {/* Marca */}
          <button
            type="button"
            onClick={() => setActiveTab("simulator")}
            className="flex shrink-0 items-center gap-2 text-left whitespace-nowrap cursor-pointer sm:gap-2.5"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0F172A] text-white shadow-xs">
              <LineChart className="h-4 w-4" strokeWidth={2.25} />
            </span>
            <span className="text-[16px] font-bold tracking-tight text-slate-900 sm:text-[17px]">
              Clarity<span className="text-emerald-600">DCA</span>
            </span>
          </button>

          {/* Navegación escritorio */}
          <nav
            aria-label="Secciones principales"
            className="hidden min-w-0 shrink items-center gap-1 rounded-xl border border-slate-200/90 bg-slate-50/90 p-1 lg:flex"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? "bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/80"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isActive ? "text-emerald-600" : "text-slate-400"
                    }`}
                  />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Badge de privacidad */}
          <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/80 px-2.5 py-1 text-[10.5px] font-medium text-emerald-800 whitespace-nowrap sm:text-[11px]">
            <Lock className="h-3 w-3 shrink-0 text-emerald-600" />
            <span>100% Local · Sin bancos</span>
          </div>
        </div>

        {/* Navegación móvil y tablet */}
        <div className="border-t border-slate-100 px-4 py-2 lg:hidden">
          <nav
            aria-label="Secciones principales móvil"
            className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100/90 p-1"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition-all cursor-pointer ${
                    isActive
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600"
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isActive ? "text-emerald-600" : "text-slate-400"
                    }`}
                  />
                  <span className="truncate">{tab.shortLabel}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Contenido principal */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {/* Propuesta de valor concisa en las vistas de herramienta */}
        {activeTab !== "newsletter" && (
          <div className="mb-6 sm:mb-7">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {activeTab === "simulator"
                ? "Descubre cuánto se comen las comisiones ocultas"
                : "Equilibra tu cartera sin vender nada"}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              {activeTab === "simulator"
                ? "Deja de perder miles de euros en comisiones ocultas y olvídate del Excel. Sin conectar bancos, 100 % privado en tu navegador."
                : "Introduce cuánto vas a invertir este mes y ClarityDCA te dirá exactamente qué comprar para mantener tus pesos objetivo."}
            </p>
          </div>
        )}

        {activeTab === "simulator" && (
          <FeeSimulatorTab onGoToPortfolio={() => setActiveTab("portfolio")} />
        )}
        {activeTab === "portfolio" && <PortfolioRebalanceTab />}
        {activeTab === "newsletter" && <NewsletterTab />}
      </main>

      {/* Footer legal discreto */}
      <footer className="mt-auto border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 px-4 py-5 text-xs leading-relaxed text-slate-500 sm:flex-row sm:items-center sm:px-6">
          <p className="max-w-4xl">
            <strong className="font-semibold text-slate-600">
              Aviso de transparencia:
            </strong>{" "}
            ClarityDCA es una herramienta de cálculo y divulgación pensada para
            ayudarte a entender tus números con mayor claridad. No ofrecemos
            asesoramiento financiero personalizado ni recomendaciones de compra
            o venta; los resultados y resúmenes son únicamente estimaciones
            matemáticas y educativas basadas en tus propios datos. Tú decides
            siempre dónde y cómo invertir.
          </p>
          <p className="shrink-0 text-slate-400">
            ClarityDCA · Local-First
          </p>
        </div>
      </footer>
    </div>
  );
}
