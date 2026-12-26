"use client";

import { useState, useSyncExternalStore } from "react";
import {
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  Sparkles,
} from "lucide-react";
import {
  clearNewsletterStorage,
  loadNewsletterFromStorage,
  saveNewsletterToStorage,
  type StoredNewsletterState,
} from "@/utils/storage";

const TOPICS = [
  { id: "msci-world", label: "MSCI World" },
  { id: "sp500", label: "S&P 500" },
  { id: "renta-fija", label: "Renta Fija" },
  { id: "cripto", label: "Cripto" },
] as const;

const emptySubscribe = () => () => {};

function NewsletterContent() {
  const [savedSub, setSavedSub] = useState<StoredNewsletterState | null>(() =>
    loadNewsletterFromStorage()
  );
  const [email, setEmail] = useState(savedSub?.email ?? "");
  const [interests, setInterests] = useState<string[]>(
    savedSub?.interests ?? ["msci-world"]
  );
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const toggleInterest = (topicId: string) => {
    setInterests((prev) =>
      prev.includes(topicId)
        ? prev.filter((item) => item !== topicId)
        : [...prev, topicId]
    );
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmed = email.trim().toLowerCase();
    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);

    if (!isValidEmail) {
      setError("Introduce una dirección de correo válida.");
      return;
    }

    const topicLabels = interests
      .map((id) => TOPICS.find((topic) => topic.id === id)?.label)
      .filter((label): label is (typeof TOPICS)[number]["label"] =>
        Boolean(label)
      );

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/subscribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: trimmed,
          topics: topicLabels,
        }),
      });

      const data = (await response.json().catch(() => null)) as {
        error?: string;
        message?: string;
      } | null;

      if (!response.ok) {
        setError(
          data?.error ??
            "No pudimos completar tu suscripción ahora mismo. Inténtalo de nuevo en unos minutos."
        );
        return;
      }

      const record: StoredNewsletterState = {
        email: trimmed,
        interests,
        subscribedAt: new Date().toISOString(),
      };
      saveNewsletterToStorage(record);
      setSavedSub(record);
    } catch {
      setError(
        "No pudimos conectar ahora mismo. Comprueba tu conexión e inténtalo de nuevo."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = () => {
    setEmail(savedSub?.email ?? "");
    setInterests(savedSub?.interests ?? ["msci-world"]);
    setSavedSub(null);
  };

  const handleRemoveDemo = () => {
    clearNewsletterStorage();
    setSavedSub(null);
    setEmail("");
    setInterests(["msci-world"]);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-10 py-2">
      {/* Cabecera editorial */}
      <section className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-2xs">
          <Mail className="h-3.5 w-3.5 text-emerald-600" />
          Newsletter gratuita · 1 correo por semana
        </span>

        <h2 className="mt-5 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl leading-[1.15]">
          El mercado explicado para humanos. Cada domingo en 3 minutos.
        </h2>

        <p className="mx-auto mt-4 max-w-xl text-base text-slate-600 leading-relaxed">
          Sin gráficos de velas, sin jerga y sin alarmismo. Solo lo que importa
          para tu cartera a largo plazo.
        </p>
      </section>

      {/* Tarjeta de suscripción */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        {savedSub ? (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-slate-900">
                ¡Listo! Te has suscrito a El mercado en 3 min.
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                El próximo domingo recibirás tu primer resumen en{" "}
                <strong className="font-semibold text-slate-900">
                  {savedSub.email}
                </strong>
                .
              </p>
            </div>

            {savedSub.interests.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                {savedSub.interests.map((id) => {
                  const topic = TOPICS.find((t) => t.id === id);
                  return (
                    <span
                      key={id}
                      className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700"
                    >
                      {topic?.label ?? id}
                    </span>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2 text-xs">
              <button
                type="button"
                onClick={handleEdit}
                className="font-medium text-slate-600 underline underline-offset-4 hover:text-slate-900 cursor-pointer"
              >
                Editar preferencias
              </button>
              <span className="text-slate-300">·</span>
              <button
                type="button"
                onClick={handleRemoveDemo}
                className="font-medium text-slate-500 hover:text-red-600 cursor-pointer"
              >
                Usar otro correo
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div className="space-y-2">
              <label
                htmlFor="newsletter-email"
                className="block text-sm font-medium text-slate-900"
              >
                Tu correo electrónico
              </label>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  id="newsletter-email"
                  type="email"
                  value={email}
                  disabled={isSubmitting}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="hola@ejemplo.es"
                  autoComplete="email"
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-300 focus:border-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:cursor-not-allowed disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Suscribiendo...
                    </>
                  ) : (
                    "Suscribirme gratis"
                  )}
                </button>
              </div>
              {error && (
                <p role="alert" className="text-xs font-medium text-red-600">
                  {error}
                </p>
              )}
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-medium text-slate-500">
                Temas que más te interesan (opcional):
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {TOPICS.map((topic) => {
                  const checked = interests.includes(topic.id);
                  return (
                    <label
                      key={topic.id}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors cursor-pointer select-none ${
                        checked
                          ? "border-slate-900 bg-slate-900/[0.03] text-slate-900"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={isSubmitting}
                        onChange={() => toggleInterest(topic.id)}
                        className="sr-only"
                      />
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                          checked
                            ? "border-slate-900 bg-slate-900 text-white"
                            : "border-slate-300 bg-white"
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                      </span>
                      <span>{topic.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <p className="text-[11px] text-slate-400">
              Cero spam. Solo 1 correo cada domingo y puedes darte de baja en
              cualquier momento.
            </p>
          </form>
        )}
      </section>

      {/* Muestra visual: Edición #0 */}
      <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-6 py-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-slate-500" />
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Edición #0 · Ejemplo de lectura
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <Clock className="h-3.5 w-3.5" />3 min de lectura
          </span>
        </div>

        <div className="space-y-7 px-6 py-7 sm:px-8 sm:py-8">
          <header className="border-b border-slate-100 pb-5">
            <p className="text-xs font-medium text-emerald-700">
              Domingo · Resumen semanal de ClarityDCA
            </p>
            <h3 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Mucho ruido en los titulares, poco cambio para tu futuro
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Esta semana se ha hablado de tipos, récords y sustos de última
              hora. Aquí tienes lo único que merece tres minutos de tu café.
            </p>
          </header>

          <section className="space-y-2">
            <h4 className="text-base font-semibold text-slate-900">
              1. Qué pasó con los tipos de interés
            </h4>
            <p className="text-[15px] text-slate-600 leading-relaxed">
              Los bancos centrales han mantenido un tono prudente: la inflación
              en la zona euro y en Estados Unidos sigue moderándose, pero no tan
              rápido como para anunciar bajadas agresivas. Para quien invierte en{" "}
              <strong className="font-medium text-slate-800">renta fija</strong>
              , significa que los bonos continúan ofreciendo un cupón razonable
              como colchón de estabilidad.
            </p>
          </section>

          <section className="space-y-2">
            <h4 className="text-base font-semibold text-slate-900">
              2. Resultados trimestrales en EE. UU.
            </h4>
            <p className="text-[15px] text-slate-600 leading-relaxed">
              Más del 70 % de las grandes empresas del S&amp;P 500 que han
              presentado cuentas han superado ligeramente las previsiones de
              beneficios. Lo interesante no es el dato exacto del trimestre, sino
              que el motor real de un fondo indexado a largo plazo sigue siendo
              el mismo: empresas reales vendiendo productos y mejorando
              márgenes.
            </p>
          </section>

          <section className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-5">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="space-y-1.5">
                <h4 className="text-base font-semibold text-slate-900">
                  3. ¿Qué debes hacer con tu cartera indexada esta semana?
                  (Respuesta: nada, sigue con tu plan).
                </h4>
                <p className="text-sm text-slate-700 leading-relaxed">
                  Si tu día de aportación mensual aún no ha llegado, cierra la
                  app y disfruta del domingo. Si ya te toca aportar, usa el
                  apartado de equilibrar tu cartera para comprar el fondo que se
                  haya quedado más
                  rezagado respecto a tu peso objetivo. La disciplina aburrida es
                  la que gana a 20 años.
                </p>
              </div>
            </div>
          </section>
        </div>
      </article>

      {/* Nota sutil de transparencia */}
      <p className="text-center text-xs text-slate-500">
        Contenido meramente divulgativo y educativo. No constituye asesoramiento
        financiero ni recomendaciones de compra o venta.
      </p>
    </div>
  );
}

export function NewsletterTab() {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!isClient) {
    return (
      <div className="mx-auto max-w-2xl space-y-6 py-2">
        <div className="h-28 animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  return <NewsletterContent />;
}
