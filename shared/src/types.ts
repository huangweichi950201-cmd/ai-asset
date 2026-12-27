export type CurrencyCode = "TWD" | "USD" | "HKD" | "JPY";
export type MarketCode = "TW" | "US" | "HK" | "JP";
export type GeneralAssetCategory = "不動產" | "動產" | "基金" | "現金與存款";
export type AssetCategory = "證券" | GeneralAssetCategory;

export interface SecurityHolding {
  id: number;
  name: string;
  market: MarketCode;
  symbol: string;
  shares: number;
  fallbackPrice: number | null;
  averageCost: number | null;
  note: string;
}

export interface SecurityValuation {
  holding: SecurityHolding;
  currency: CurrencyCode;
  querySymbol: string;
  unitPrice: number;
  usedFallbackPrice: boolean;
  exchangeRate: number;
  usedFallbackRate: boolean;
  originalMarketValue: number;
  twdMarketValue: number;
  twdCost: number | null;
  unrealizedPnl: number | null;
  unrealizedReturnRate: number | null;
  portfolioShare: number;
}

export interface GeneralAsset {
  id: number;
  name: string;
  category: GeneralAssetCategory;
  currency: CurrencyCode;
  costOriginal: number | null;
  valueOriginal: number;
  updatedAt: string;
  note: string;
}

export interface GeneralAssetValuation {
  asset: GeneralAsset;
  exchangeRate: number;
  usedFallbackRate: boolean;
  twdMarketValue: number;
  twdCost: number | null;
  unrealizedPnl: number | null;
  unrealizedReturnRate: number | null;
  portfolioShare: number;
}

export interface LiabilityItem {
  id: number;
  name: string;
  amountTwd: number;
  note: string;
}

export interface DashboardSummary {
  totalAssetsTwd: number;
  totalLiabilitiesTwd: number;
  netWorthTwd: number;
  securitiesTotalTwd: number;
  realAndMovableTotalTwd: number;
  fundsAndCashTotalTwd: number;
  categoryBreakdown: Record<AssetCategory, number>;
  marketBreakdown: Record<MarketCode, number>;
}
