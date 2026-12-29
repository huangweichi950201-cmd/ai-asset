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

export type CreateSecurityInput = Omit<SecurityHolding, "id">;
export type UpdateSecurityInput = CreateSecurityInput;

export type CreateGeneralAssetInput = Omit<GeneralAsset, "id">;
export type UpdateGeneralAssetInput = CreateGeneralAssetInput;

export type CreateLiabilityInput = Omit<LiabilityItem, "id">;
export type UpdateLiabilityInput = CreateLiabilityInput;

export interface MonthlySnapshot {
  id: number;
  snapshotDate: string;
  totalAssetsTwd: number;
  securitiesTwd: number;
  realAndMovableTwd: number;
  fundsAndCashTwd: number;
  netWorthTwd: number;
  createdAt: string;
}

export interface SnapshotAnalytics {
  momGrowthRate: number | null;
  maxDrawdown: number | null;
  cagr: number | null;
}

export interface ExchangeRatesState {
  rates: Record<CurrencyCode, number>;
  usedFallback: Record<CurrencyCode, boolean>;
  fetchedAt: string | null;
}

export interface DashboardResponse {
  summary: DashboardSummary;
  totalUnrealizedReturnRate: number | null;
  securities: SecurityValuation[];
  generalAssets: GeneralAssetValuation[];
  liabilities: LiabilityItem[];
  exchangeRates: ExchangeRatesState;
  snapshots: MonthlySnapshot[];
  analytics: SnapshotAnalytics;
  lastRefreshedAt: string | null;
}

export interface AssetBackupPayload {
  exportedAt: string;
  version: number;
  securities: SecurityHolding[];
  generalAssets: GeneralAsset[];
  liabilities: LiabilityItem[];
  snapshots: MonthlySnapshot[];
}
