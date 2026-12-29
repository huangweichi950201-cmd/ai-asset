import type {
  AssetCategory,
  CurrencyCode,
  DashboardSummary,
  GeneralAsset,
  GeneralAssetValuation,
  LiabilityItem,
  MarketCode,
  MonthlySnapshot,
  SecurityHolding,
  SecurityValuation,
  SnapshotAnalytics
} from "./types.ts";

export const FALLBACK_EXCHANGE_RATES: Record<CurrencyCode, number> = {
  TWD: 1,
  USD: 32.9905,
  HKD: 4.2098,
  JPY: 0.2039
};

export function getMarketCurrency(market: MarketCode): CurrencyCode {
  switch (market) {
    case "TW":
      return "TWD";
    case "US":
      return "USD";
    case "HK":
      return "HKD";
    case "JP":
      return "JPY";
  }
}

export function formatQuerySymbol(market: MarketCode, symbol: string): string {
  const trimmed = symbol.trim();
  switch (market) {
    case "TW":
      return `TPE:${trimmed}`;
    case "HK":
      return `HKG:${trimmed.padStart(4, "0")}`;
    case "JP":
      return `TYO:${trimmed}`;
    case "US":
      return trimmed;
  }
}

export function formatYahooSymbol(market: MarketCode, symbol: string): string {
  const trimmed = symbol.trim().toUpperCase();
  switch (market) {
    case "TW":
      return `${trimmed}.TW`;
    case "HK":
      return `${trimmed.padStart(4, "0")}.HK`;
    case "JP":
      return `${trimmed}.T`;
    case "US":
      return trimmed;
  }
}

export function resolveExchangeRate(
  currency: CurrencyCode,
  liveRates: Partial<Record<CurrencyCode, number>>
): { rate: number; usedFallback: boolean } {
  if (currency === "TWD") {
    return { rate: 1, usedFallback: false };
  }
  const live = liveRates[currency];
  if (typeof live === "number" && Number.isFinite(live) && live > 0) {
    return { rate: live, usedFallback: false };
  }
  return { rate: FALLBACK_EXCHANGE_RATES[currency], usedFallback: true };
}

export function calculateUnrealizedMetrics(
  twdMarketValue: number,
  twdCost: number | null
): { unrealizedPnl: number | null; unrealizedReturnRate: number | null } {
  if (twdCost === null) {
    return { unrealizedPnl: null, unrealizedReturnRate: null };
  }
  const unrealizedPnl = twdMarketValue - twdCost;
  const unrealizedReturnRate = twdCost > 0 ? unrealizedPnl / twdCost : null;
  return { unrealizedPnl, unrealizedReturnRate };
}

export function calculateSecurityValuation(
  holding: SecurityHolding,
  livePrice: number | null,
  liveRates: Partial<Record<CurrencyCode, number>>
): Omit<SecurityValuation, "portfolioShare"> {
  const currency = getMarketCurrency(holding.market);
  const querySymbol = formatQuerySymbol(holding.market, holding.symbol);
  const hasLivePrice =
    typeof livePrice === "number" && Number.isFinite(livePrice) && livePrice > 0;
  const fallbackPrice =
    typeof holding.fallbackPrice === "number" &&
    Number.isFinite(holding.fallbackPrice) &&
    holding.fallbackPrice >= 0
      ? holding.fallbackPrice
      : 0;
  const unitPrice = hasLivePrice ? livePrice : fallbackPrice;
  const usedFallbackPrice = !hasLivePrice;
  const { rate, usedFallback: usedFallbackRate } = resolveExchangeRate(
    currency,
    liveRates
  );

  const originalMarketValue = holding.shares * unitPrice;
  const twdMarketValue = originalMarketValue * rate;
  const twdCost =
    holding.averageCost !== null ? holding.shares * holding.averageCost * rate : null;
  const { unrealizedPnl, unrealizedReturnRate } = calculateUnrealizedMetrics(
    twdMarketValue,
    twdCost
  );

  return {
    holding,
    currency,
    querySymbol,
    unitPrice,
    usedFallbackPrice,
    exchangeRate: rate,
    usedFallbackRate,
    originalMarketValue,
    twdMarketValue,
    twdCost,
    unrealizedPnl,
    unrealizedReturnRate
  };
}

export function calculateGeneralAssetValuation(
  asset: GeneralAsset,
  liveRates: Partial<Record<CurrencyCode, number>>
): Omit<GeneralAssetValuation, "portfolioShare"> {
  const { rate, usedFallback: usedFallbackRate } = resolveExchangeRate(
    asset.currency,
    liveRates
  );
  const twdMarketValue = asset.valueOriginal * rate;
  const twdCost = asset.costOriginal !== null ? asset.costOriginal * rate : null;
  const { unrealizedPnl, unrealizedReturnRate } = calculateUnrealizedMetrics(
    twdMarketValue,
    twdCost
  );

  return {
    asset,
    exchangeRate: rate,
    usedFallbackRate,
    twdMarketValue,
    twdCost,
    unrealizedPnl,
    unrealizedReturnRate
  };
}

export function calculateDashboardSummary(
  securities: ReadonlyArray<Omit<SecurityValuation, "portfolioShare">>,
  generalAssets: ReadonlyArray<Omit<GeneralAssetValuation, "portfolioShare">>,
  liabilities: ReadonlyArray<LiabilityItem>
): DashboardSummary {
  const categoryBreakdown: Record<AssetCategory, number> = {
    不動產: 0,
    動產: 0,
    證券: 0,
    基金: 0,
    現金與存款: 0
  };
  const marketBreakdown: Record<MarketCode, number> = {
    TW: 0,
    US: 0,
    HK: 0,
    JP: 0
  };

  for (const item of securities) {
    categoryBreakdown.證券 += item.twdMarketValue;
    marketBreakdown[item.holding.market] += item.twdMarketValue;
  }

  for (const item of generalAssets) {
    categoryBreakdown[item.asset.category] += item.twdMarketValue;
  }

  const securitiesTotalTwd = categoryBreakdown.證券;
  const realAndMovableTotalTwd =
    categoryBreakdown.不動產 + categoryBreakdown.動產;
  const fundsAndCashTotalTwd =
    categoryBreakdown.基金 + categoryBreakdown.現金與存款;
  const totalAssetsTwd =
    securitiesTotalTwd + realAndMovableTotalTwd + fundsAndCashTotalTwd;
  const totalLiabilitiesTwd = liabilities.reduce(
    (sum, item) => sum + item.amountTwd,
    0
  );

  return {
    totalAssetsTwd,
    totalLiabilitiesTwd,
    netWorthTwd: totalAssetsTwd - totalLiabilitiesTwd,
    securitiesTotalTwd,
    realAndMovableTotalTwd,
    fundsAndCashTotalTwd,
    categoryBreakdown,
    marketBreakdown
  };
}

export function attachPortfolioShares(
  securities: ReadonlyArray<Omit<SecurityValuation, "portfolioShare">>,
  generalAssets: ReadonlyArray<Omit<GeneralAssetValuation, "portfolioShare">>,
  totalAssetsTwd: number
): {
  securities: SecurityValuation[];
  generalAssets: GeneralAssetValuation[];
} {
  const safeShare = (value: number): number =>
    totalAssetsTwd > 0 ? value / totalAssetsTwd : 0;

  return {
    securities: securities.map((item) => ({
      ...item,
      portfolioShare: safeShare(item.twdMarketValue)
    })),
    generalAssets: generalAssets.map((item) => ({
      ...item,
      portfolioShare: safeShare(item.twdMarketValue)
    }))
  };
}

export function calculateTotalUnrealizedReturnRate(
  securities: ReadonlyArray<Pick<SecurityValuation, "twdCost" | "twdMarketValue">>,
  generalAssets: ReadonlyArray<Pick<GeneralAssetValuation, "twdCost" | "twdMarketValue">>
): number | null {
  let totalCost = 0;
  let totalMarketValueWithCost = 0;

  for (const item of [...securities, ...generalAssets]) {
    if (item.twdCost !== null && item.twdCost > 0) {
      totalCost += item.twdCost;
      totalMarketValueWithCost += item.twdMarketValue;
    }
  }

  if (totalCost <= 0) {
    return null;
  }
  return (totalMarketValueWithCost - totalCost) / totalCost;
}

export function calculateSnapshotAnalytics(
  snapshots: ReadonlyArray<MonthlySnapshot>
): SnapshotAnalytics {
  if (snapshots.length < 2) {
    return { momGrowthRate: null, maxDrawdown: null, cagr: null };
  }

  const ordered = [...snapshots].sort((a, b) =>
    a.snapshotDate.localeCompare(b.snapshotDate)
  );
  const latest = ordered[ordered.length - 1];
  const prev = ordered[ordered.length - 2];
  const first = ordered[0];

  const momGrowthRate =
    latest && prev && prev.totalAssetsTwd > 0
      ? (latest.totalAssetsTwd - prev.totalAssetsTwd) / prev.totalAssetsTwd
      : null;

  let runningPeak = 0;
  let maxDrawdown: number | null = null;
  for (const snap of ordered) {
    if (snap.totalAssetsTwd > runningPeak) {
      runningPeak = snap.totalAssetsTwd;
    }
    if (runningPeak > 0) {
      const dd = (snap.totalAssetsTwd - runningPeak) / runningPeak;
      if (maxDrawdown === null || dd < maxDrawdown) {
        maxDrawdown = dd;
      }
    }
  }

  let cagr: number | null = null;
  if (first && latest && first.totalAssetsTwd > 0 && latest.totalAssetsTwd > 0) {
    const startMs = Date.parse(`${first.snapshotDate}T00:00:00Z`);
    const endMs = Date.parse(`${latest.snapshotDate}T00:00:00Z`);
    const days = (endMs - startMs) / (1000 * 60 * 60 * 24);
    if (Number.isFinite(days) && days >= 365) {
      const years = days / 365;
      cagr = (latest.totalAssetsTwd / first.totalAssetsTwd) ** (1 / years) - 1;
    }
  }

  return { momGrowthRate, maxDrawdown, cagr };
}
