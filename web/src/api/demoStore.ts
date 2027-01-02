import {
  attachPortfolioShares,
  calculateDashboardSummary,
  calculateGeneralAssetValuation,
  calculateSecurityValuation,
  calculateSnapshotAnalytics,
  calculateTotalUnrealizedReturnRate,
  resolveExchangeRate
} from "../../../shared/src/formulas.ts";
import type {
  AssetBackupPayload,
  CreateGeneralAssetInput,
  CreateLiabilityInput,
  CreateSecurityInput,
  CurrencyCode,
  DashboardResponse,
  ExchangeRatesState,
  GeneralAsset,
  LiabilityItem,
  MonthlySnapshot,
  SecurityHolding,
  UpdateGeneralAssetInput,
  UpdateLiabilityInput,
  UpdateSecurityInput
} from "../../../shared/src/types.ts";

const STORAGE_KEY = "ai-asset-demo-v1";

interface DemoDbState {
  nextId: number;
  securities: SecurityHolding[];
  generalAssets: GeneralAsset[];
  liabilities: LiabilityItem[];
  snapshots: MonthlySnapshot[];
  lastRefreshedAt: string | null;
}

function createInitialDemoState(): DemoDbState {
  return {
    nextId: 100,
    lastRefreshedAt: "2026-12-24T15:00:00.000Z",
    securities: [
      {
        id: 1,
        name: "台積電",
        market: "TW",
        symbol: "2330",
        shares: 1000,
        fallbackPrice: 2120,
        averageCost: 1500,
        note: "2026-12-24 驗算範例"
      },
      {
        id: 2,
        name: "元大台灣50",
        market: "TW",
        symbol: "0050",
        shares: 5000,
        fallbackPrice: 89.25,
        averageCost: 75,
        note: "2026-12-24 驗算範例"
      },
      {
        id: 3,
        name: "元大高股息",
        market: "TW",
        symbol: "0056",
        shares: 4000,
        fallbackPrice: 44.76,
        averageCost: 38,
        note: "2026-12-24 驗算範例"
      },
      {
        id: 4,
        name: "Vanguard S&P 500 ETF",
        market: "US",
        symbol: "VOO",
        shares: 15,
        fallbackPrice: 680.68,
        averageCost: 520,
        note: "2026-12-24 驗算範例"
      }
    ],
    generalAssets: [
      {
        id: 11,
        name: "自住公寓（台中）",
        category: "不動產",
        currency: "TWD",
        costOriginal: 10500000,
        valueOriginal: 12500000,
        updatedAt: "2026-12-24",
        note: "2026-12-24 驗算範例"
      },
      {
        id: 12,
        name: "自用休旅車",
        category: "動產",
        currency: "TWD",
        costOriginal: 950000,
        valueOriginal: 720000,
        updatedAt: "2026-12-24",
        note: "2026-12-24 驗算範例"
      },
      {
        id: 13,
        name: "全球科技股票型基金",
        category: "基金",
        currency: "TWD",
        costOriginal: 320000,
        valueOriginal: 380000,
        updatedAt: "2026-12-24",
        note: "2026-12-24 驗算範例"
      },
      {
        id: 14,
        name: "活期與定期存款",
        category: "現金與存款",
        currency: "TWD",
        costOriginal: null,
        valueOriginal: 650000,
        updatedAt: "2026-12-24",
        note: "基準日期 2026-12-24"
      }
    ],
    liabilities: [],
    snapshots: [
      {
        id: 21,
        snapshotDate: "2026-10-01",
        totalAssetsTwd: 16580000,
        securitiesTwd: 2620000,
        realAndMovableTwd: 13220000,
        fundsAndCashTwd: 740000,
        netWorthTwd: 16580000,
        createdAt: "2026-10-01T00:00:00.000Z"
      },
      {
        id: 22,
        snapshotDate: "2026-11-01",
        totalAssetsTwd: 16950000,
        securitiesTwd: 2810000,
        realAndMovableTwd: 13220000,
        fundsAndCashTwd: 920000,
        netWorthTwd: 16950000,
        createdAt: "2026-11-01T00:00:00.000Z"
      },
      {
        id: 23,
        snapshotDate: "2026-12-24",
        totalAssetsTwd: 17332130,
        securitiesTwd: 3082130,
        realAndMovableTwd: 13220000,
        fundsAndCashTwd: 1030000,
        netWorthTwd: 17332130,
        createdAt: "2026-12-24T00:00:00.000Z"
      }
    ]
  };
}

function loadState(): DemoDbState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialDemoState();
      saveState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as DemoDbState;
    if (
      !parsed ||
      !Array.isArray(parsed.securities) ||
      !Array.isArray(parsed.generalAssets) ||
      !Array.isArray(parsed.liabilities) ||
      !Array.isArray(parsed.snapshots)
    ) {
      throw new Error("Invalid demo state");
    }
    return parsed;
  } catch {
    const initial = createInitialDemoState();
    saveState(initial);
    return initial;
  }
}

function saveState(state: DemoDbState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or privacy-mode errors in demo mode
  }
}

function buildExchangeRatesState(): ExchangeRatesState {
  const currencies: CurrencyCode[] = ["TWD", "USD", "HKD", "JPY"];
  const rates = {} as Record<CurrencyCode, number>;
  const usedFallback = {} as Record<CurrencyCode, boolean>;

  for (const currency of currencies) {
    const resolved = resolveExchangeRate(currency, {});
    rates[currency] = resolved.rate;
    usedFallback[currency] = resolved.usedFallback;
  }

  return { rates, usedFallback, fetchedAt: null };
}

function buildDashboard(state: DemoDbState): DashboardResponse {
  const rawSec = state.securities.map((holding) =>
    calculateSecurityValuation(holding, null, {})
  );
  const rawGen = state.generalAssets.map((asset) =>
    calculateGeneralAssetValuation(asset, {})
  );

  const summary = calculateDashboardSummary(rawSec, rawGen, state.liabilities);
  const { securities, generalAssets } = attachPortfolioShares(
    rawSec,
    rawGen,
    summary.totalAssetsTwd
  );
  const totalUnrealizedReturnRate = calculateTotalUnrealizedReturnRate(
    securities,
    generalAssets
  );
  const analytics = calculateSnapshotAnalytics(state.snapshots);

  return {
    summary,
    totalUnrealizedReturnRate,
    securities,
    generalAssets,
    liabilities: state.liabilities,
    exchangeRates: buildExchangeRatesState(),
    snapshots: [...state.snapshots].sort((a, b) =>
      a.snapshotDate.localeCompare(b.snapshotDate)
    ),
    analytics,
    lastRefreshedAt: state.lastRefreshedAt
  };
}

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function escapeCsvCell(value: string | number | null): string {
  if (value === null) {
    return "";
  }
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const demoStore = {
  getDashboard: async (): Promise<DashboardResponse> => buildDashboard(loadState()),

  refreshQuotes: async (): Promise<DashboardResponse> => {
    const state = loadState();
    state.lastRefreshedAt = new Date().toISOString();
    saveState(state);
    return buildDashboard(state);
  },

  loadSampleData: async (): Promise<DashboardResponse> => {
    const fresh = createInitialDemoState();
    saveState(fresh);
    return buildDashboard(fresh);
  },

  createSecurity: async (input: CreateSecurityInput): Promise<SecurityHolding> => {
    const state = loadState();
    const created: SecurityHolding = { id: state.nextId++, ...input };
    state.securities.push(created);
    saveState(state);
    return created;
  },

  updateSecurity: async (
    id: number,
    input: UpdateSecurityInput
  ): Promise<SecurityHolding> => {
    const state = loadState();
    const idx = state.securities.findIndex((item) => item.id === id);
    if (idx === -1) {
      throw new Error("找不到指定證券項目");
    }
    const updated: SecurityHolding = { id, ...input };
    state.securities[idx] = updated;
    saveState(state);
    return updated;
  },

  deleteSecurity: async (id: number): Promise<void> => {
    const state = loadState();
    state.securities = state.securities.filter((item) => item.id !== id);
    saveState(state);
  },

  createGeneralAsset: async (
    input: CreateGeneralAssetInput
  ): Promise<GeneralAsset> => {
    const state = loadState();
    const created: GeneralAsset = { id: state.nextId++, ...input };
    state.generalAssets.push(created);
    saveState(state);
    return created;
  },

  updateGeneralAsset: async (
    id: number,
    input: UpdateGeneralAssetInput
  ): Promise<GeneralAsset> => {
    const state = loadState();
    const idx = state.generalAssets.findIndex((item) => item.id === id);
    if (idx === -1) {
      throw new Error("找不到指定一般資產項目");
    }
    const updated: GeneralAsset = { id, ...input };
    state.generalAssets[idx] = updated;
    saveState(state);
    return updated;
  },

  deleteGeneralAsset: async (id: number): Promise<void> => {
    const state = loadState();
    state.generalAssets = state.generalAssets.filter((item) => item.id !== id);
    saveState(state);
  },

  createLiability: async (input: CreateLiabilityInput): Promise<LiabilityItem> => {
    const state = loadState();
    const created: LiabilityItem = { id: state.nextId++, ...input };
    state.liabilities.push(created);
    saveState(state);
    return created;
  },

  updateLiability: async (
    id: number,
    input: UpdateLiabilityInput
  ): Promise<LiabilityItem> => {
    const state = loadState();
    const idx = state.liabilities.findIndex((item) => item.id === id);
    if (idx === -1) {
      throw new Error("找不到指定負債項目");
    }
    const updated: LiabilityItem = { id, ...input };
    state.liabilities[idx] = updated;
    saveState(state);
    return updated;
  },

  deleteLiability: async (id: number): Promise<void> => {
    const state = loadState();
    state.liabilities = state.liabilities.filter((item) => item.id !== id);
    saveState(state);
  },

  createSnapshot: async (snapshotDate: string): Promise<MonthlySnapshot> => {
    const state = loadState();
    const dashboard = buildDashboard(state);
    const createdAt = new Date().toISOString();
    const existingIdx = state.snapshots.findIndex(
      (s) => s.snapshotDate === snapshotDate
    );
    const record: MonthlySnapshot = {
      id: existingIdx === -1 ? state.nextId++ : (state.snapshots[existingIdx]?.id ?? state.nextId++),
      snapshotDate,
      totalAssetsTwd: dashboard.summary.totalAssetsTwd,
      securitiesTwd: dashboard.summary.securitiesTotalTwd,
      realAndMovableTwd: dashboard.summary.realAndMovableTotalTwd,
      fundsAndCashTwd: dashboard.summary.fundsAndCashTotalTwd,
      netWorthTwd: dashboard.summary.netWorthTwd,
      createdAt
    };
    if (existingIdx === -1) {
      state.snapshots.push(record);
    } else {
      state.snapshots[existingIdx] = record;
    }
    saveState(state);
    return record;
  },

  deleteSnapshot: async (id: number): Promise<void> => {
    const state = loadState();
    state.snapshots = state.snapshots.filter((item) => item.id !== id);
    saveState(state);
  },

  exportJson: (): void => {
    const state = loadState();
    const payload: AssetBackupPayload = {
      exportedAt: new Date().toISOString(),
      version: 1,
      securities: state.securities,
      generalAssets: state.generalAssets,
      liabilities: state.liabilities,
      snapshots: state.snapshots
    };
    triggerDownload(
      "ai-asset-demo-backup.json",
      JSON.stringify(payload, null, 2),
      "application/json; charset=utf-8"
    );
  },

  exportCsv: (): void => {
    const dashboard = buildDashboard(loadState());
    const header = [
      "資產大類",
      "名稱",
      "市場/子類別",
      "代號",
      "數量/股數",
      "計價幣別",
      "單價/原幣市值",
      "匯率",
      "折合台幣市值",
      "折合台幣成本",
      "未實現損益(TWD)",
      "未實現報酬率(%)",
      "佔總資產比例(%)",
      "備援狀態",
      "備註"
    ];
    const rows: string[] = [header.map(escapeCsvCell).join(",")];

    for (const s of dashboard.securities) {
      rows.push(
        [
          "證券",
          s.holding.name,
          s.holding.market,
          s.querySymbol,
          s.holding.shares,
          s.currency,
          s.unitPrice,
          s.exchangeRate,
          Math.round(s.twdMarketValue),
          s.twdCost !== null ? Math.round(s.twdCost) : null,
          s.unrealizedPnl !== null ? Math.round(s.unrealizedPnl) : null,
          s.unrealizedReturnRate !== null
            ? Number((s.unrealizedReturnRate * 100).toFixed(2))
            : null,
          Number((s.portfolioShare * 100).toFixed(2)),
          "使用備援",
          s.holding.note
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }

    for (const g of dashboard.generalAssets) {
      rows.push(
        [
          g.asset.category,
          g.asset.name,
          g.asset.category,
          "",
          1,
          g.asset.currency,
          g.asset.valueOriginal,
          g.exchangeRate,
          Math.round(g.twdMarketValue),
          g.twdCost !== null ? Math.round(g.twdCost) : null,
          g.unrealizedPnl !== null ? Math.round(g.unrealizedPnl) : null,
          g.unrealizedReturnRate !== null
            ? Number((g.unrealizedReturnRate * 100).toFixed(2))
            : null,
          Number((g.portfolioShare * 100).toFixed(2)),
          g.usedFallbackRate ? "使用備援匯率" : "基準匯率",
          g.asset.note
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }

    triggerDownload(
      "ai-asset-demo-export.csv",
      `\uFEFF${rows.join("\r\n")}`,
      "text/csv; charset=utf-8"
    );
  }
};
