import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ClarityDCA — Simulador de comisiones y equilibrio de cartera",
  description:
    "Deja de perder miles de euros en comisiones ocultas y olvídate del Excel. Simula el impacto de la comisión anual, equilibra tu cartera sin vender nada y lee el mercado en 3 minutos. 100% local en tu dispositivo.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#F8FAFC] font-sans text-[#0F172A] selection:bg-slate-900 selection:text-white flex flex-col">
        {children}
      </body>
    </html>
  );
}
