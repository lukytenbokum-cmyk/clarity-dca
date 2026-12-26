import type { Asset } from "@/utils/rebalanceCalculator";

export const STORAGE_KEYS = {
  portfolio: "claritydca_portfolio_v1",
  newsletter: "claritydca_newsletter_v1",
} as const;

export interface StoredPortfolioState {
  version: 1;
  updatedAt: string;
  monthlyContribution: number;
  assets: Asset[];
}

export interface StoredNewsletterState {
  email: string;
  interests: string[];
  subscribedAt: string;
}

function isValidAsset(value: unknown): value is Asset {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  const hasValidTer =
    candidate.feeTer === undefined ||
    (typeof candidate.feeTer === "number" && Number.isFinite(candidate.feeTer));

  return (
    typeof candidate.id === "string" &&
    candidate.id.trim().length > 0 &&
    typeof candidate.name === "string" &&
    typeof candidate.currentValue === "number" &&
    Number.isFinite(candidate.currentValue) &&
    candidate.currentValue >= 0 &&
    typeof candidate.targetWeight === "number" &&
    Number.isFinite(candidate.targetWeight) &&
    candidate.targetWeight >= 0 &&
    hasValidTer
  );
}

export function parsePortfolioPayload(raw: unknown): StoredPortfolioState | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Record<string, unknown>;

  if (!Array.isArray(data.assets) || data.assets.length === 0) {
    return null;
  }

  const validAssets = data.assets.filter(isValidAsset);
  if (validAssets.length !== data.assets.length) {
    return null;
  }

  const monthlyContribution =
    typeof data.monthlyContribution === "number" &&
    Number.isFinite(data.monthlyContribution) &&
    data.monthlyContribution >= 0
      ? data.monthlyContribution
      : 300;

  return {
    version: 1,
    updatedAt:
      typeof data.updatedAt === "string"
        ? data.updatedAt
        : new Date().toISOString(),
    monthlyContribution,
    assets: validAssets,
  };
}

export function loadPortfolioFromStorage(): StoredPortfolioState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.portfolio);
    if (!raw) return null;
    return parsePortfolioPayload(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function savePortfolioToStorage(state: StoredPortfolioState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.portfolio, JSON.stringify(state));
  } catch {
    // Silenciar errores de cuota en navegadores restringidos
  }
}

export function clearPortfolioStorage(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEYS.portfolio);
  } catch {
    // Ignorar
  }
}

export function loadNewsletterFromStorage(): StoredNewsletterState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.newsletter);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredNewsletterState>;
    if (
      typeof parsed.email !== "string" ||
      !Array.isArray(parsed.interests) ||
      typeof parsed.subscribedAt !== "string"
    ) {
      return null;
    }
    return {
      email: parsed.email,
      interests: parsed.interests.filter((item): item is string => typeof item === "string"),
      subscribedAt: parsed.subscribedAt,
    };
  } catch {
    return null;
  }
}

export function saveNewsletterToStorage(state: StoredNewsletterState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.newsletter, JSON.stringify(state));
  } catch {
    // Ignorar
  }
}

export function clearNewsletterStorage(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEYS.newsletter);
  } catch {
    // Ignorar
  }
}

export function triggerJsonDownload(payload: StoredPortfolioState): void {
  const datePart = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `claritydca-cartera-${datePart}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
