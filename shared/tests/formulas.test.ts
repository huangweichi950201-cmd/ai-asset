import assert from "node:assert/strict";
import { test } from "node:test";
import {
  calculateDashboardSummary,
  calculateGeneralAssetValuation,
  calculateSecurityValuation,
  formatQuerySymbol
} from "../src/formulas.ts";
import type { GeneralAsset, SecurityHolding } from "../src/types.ts";

test("formatQuerySymbol formats TW, US, HK, JP prefixes", () => {
  assert.equal(formatQuerySymbol("TW", "2330"), "TPE:2330");
  assert.equal(formatQuerySymbol("US", "VOO"), "VOO");
  assert.equal(formatQuerySymbol("HK", "700"), "HKG:0700");
  assert.equal(formatQuerySymbol("JP", "7203"), "TYO:7203");
});

test("calculateDashboardSummary matches 2026-12-24 verification sample", () => {
  const holdings: SecurityHolding[] = [
    {
      id: 1,
      name: "台積電",
      market: "TW",
      symbol: "2330",
      shares: 1000,
      fallbackPrice: 2120,
      averageCost: null,
      note: ""
    },
    {
      id: 2,
      name: "元大台灣50",
      market: "TW",
      symbol: "0050",
      shares: 5000,
      fallbackPrice: 89.25,
      averageCost: null,
      note: ""
    },
    {
      id: 3,
      name: "元大高股息",
      market: "TW",
      symbol: "0056",
      shares: 4000,
      fallbackPrice: 44.76,
      averageCost: null,
      note: ""
    },
    {
      id: 4,
      name: "VOO",
      market: "US",
      symbol: "VOO",
      shares: 15,
      fallbackPrice: 680.68,
      averageCost: null,
      note: ""
    }
  ];

  const generalAssets: GeneralAsset[] = [
    {
      id: 1,
      name: "自住公寓（台中）",
      category: "不動產",
      currency: "TWD",
      costOriginal: null,
      valueOriginal: 12500000,
      updatedAt: "2026-12-24",
      note: ""
    },
    {
      id: 2,
      name: "自用休旅車",
      category: "動產",
      currency: "TWD",
      costOriginal: null,
      valueOriginal: 720000,
      updatedAt: "2026-12-24",
      note: ""
    },
    {
      id: 3,
      name: "全球科技股票型基金",
      category: "基金",
      currency: "TWD",
      costOriginal: null,
      valueOriginal: 380000,
      updatedAt: "2026-12-24",
      note: ""
    },
    {
      id: 4,
      name: "活期與定期存款",
      category: "現金與存款",
      currency: "TWD",
      costOriginal: null,
      valueOriginal: 650000,
      updatedAt: "2026-12-24",
      note: ""
    }
  ];

  const securityValuations = holdings.map((h) =>
    calculateSecurityValuation(h, null, {})
  );
  const generalValuations = generalAssets.map((a) =>
    calculateGeneralAssetValuation(a, {})
  );
  const summary = calculateDashboardSummary(
    securityValuations,
    generalValuations,
    []
  );

  assert.equal(securityValuations[3]?.usedFallbackPrice, true);
  assert.equal(securityValuations[3]?.usedFallbackRate, true);
  assert.equal(Math.round(summary.securitiesTotalTwd), 3082130);
  assert.equal(Math.round(summary.totalAssetsTwd), 17332130);
  assert.equal(Math.round(summary.netWorthTwd), 17332130);
});

test("calculateSecurityValuation guards against zero cost division", () => {
  const holding: SecurityHolding = {
    id: 1,
    name: "Test",
    market: "TW",
    symbol: "2330",
    shares: 10,
    fallbackPrice: null,
    averageCost: 0,
    note: ""
  };
  const result = calculateSecurityValuation(holding, 100, {});
  assert.equal(result.twdMarketValue, 1000);
  assert.equal(result.twdCost, 0);
  assert.equal(result.unrealizedPnl, 1000);
  assert.equal(result.unrealizedReturnRate, null);
});
