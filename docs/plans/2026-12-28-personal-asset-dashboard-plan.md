# 個人資產檢視工具 — 完整實施計畫

## Goal Description

依據 [personal-asset-dashboard.md](file:///c:/Users/黃威齊/ai-asset/docs/specs/personal-asset-dashboard.md)、[Personal Asset Formulas.md](file:///c:/Users/黃威齊/ai-asset/docs/Personal%20Asset%20Formulas.md)、[ADR-0001](file:///c:/Users/黃威齊/ai-asset/docs/adr/0001-local-web-dashboard-architecture.md) 與 [ADR-0002](file:///c:/Users/黃威齊/ai-asset/docs/adr/0002-tech-stack-and-boundaries.md)，將目前僅具備健康檢查端點與公式骨架的 `ai-asset` 專案，完整實作為可在本機獨立運行的個人資產檢視 Web 儀表板。

本計畫基於已確認之三項技術決策展開：
1. **公開報價與匯率來源**：採用 Yahoo Finance 公開免金鑰 Chart API（`TW`/`US`/`HK`/`JP` 股價與 `USD`/`HKD`/`JPY` 對 `TWD` 匯率），連線失敗或無報價時自動退回「手動備援價」與「基準備援匯率」，並於 UI 顯示備援／離線標記。
2. **圖表實作方式**：採用純 SVG + Tailwind CSS 自繪圖表元件（五大資產類別圓環圖、證券市場分佈直條圖、月度淨值走勢折線圖），零額外圖表套件依賴。
3. **初始資料策略**：空白 SQLite 資料庫啟動，並於介面與 API 提供「一鍵載入 2026-12-24 驗算範例資料」功能。

```mermaid
flowchart LR
  Web["web/ (React + Tailwind + Pure SVG)"] -->|HTTP /api/*| Server["server/ (Node.js HTTP API)"]
  Server -->|node:sqlite| DB[("data/assets.db")]
  Server -->|HTTPS| Yahoo["Yahoo Finance v8 API"]
  Yahoo -.->|離線/失敗自動降級| Fallback["手動備援價 & 基準備援匯率"]
  Shared["shared/ (TS 型別與純算式)"] --> Web
  Shared --> Server
```

---

## Proposed Changes

### 1. 共用型別與算式引擎（`shared/`）

負責前後端共享的強型別契約與純函式估值、彙總、佔比與月度快照統計邏輯。

#### [MODIFY] [types.ts](file:///c:/Users/黃威齊/ai-asset/shared/src/types.ts)
保留既有 `CurrencyCode`、`MarketCode`、`GeneralAssetCategory`、`AssetCategory`、`SecurityHolding`、`SecurityValuation`、`GeneralAsset`、`GeneralAssetValuation`、`LiabilityItem`、`DashboardSummary`，新增以下契約型別：
- **CRUD 輸入型別**：
  - `CreateSecurityInput` / `UpdateSecurityInput`（對應 `SecurityHolding` 去掉 `id`）
  - `CreateGeneralAssetInput` / `UpdateGeneralAssetInput`（對應 `GeneralAsset` 去掉 `id`）
  - `CreateLiabilityInput` / `UpdateLiabilityInput`（對應 `LiabilityItem` 去掉 `id`）
- **快照與儀表板回應型別**：
  - `MonthlySnapshot`：`{ id: number; snapshotDate: string; totalAssetsTwd: number; securitiesTwd: number; realAndMovableTwd: number; fundsAndCashTwd: number; netWorthTwd: number; createdAt: string }`
  - `SnapshotAnalytics`：`{ momGrowthRate: number | null; maxDrawdown: number | null; cagr: number | null }`
  - `ExchangeRatesState`：`{ rates: Record<CurrencyCode, number>; usedFallback: Record<CurrencyCode, boolean>; fetchedAt: string | null }`
  - `DashboardResponse`：`{ summary: DashboardSummary; totalUnrealizedReturnRate: number | null; securities: SecurityValuation[]; generalAssets: GeneralAssetValuation[]; liabilities: LiabilityItem[]; exchangeRates: ExchangeRatesState; snapshots: MonthlySnapshot[]; analytics: SnapshotAnalytics; lastRefreshedAt: string | null }`
- **匯出備份型別**：
  - `AssetBackupPayload`：`{ exportedAt: string; version: number; securities: SecurityHolding[]; generalAssets: GeneralAsset[]; liabilities: LiabilityItem[]; snapshots: MonthlySnapshot[] }`

#### [MODIFY] [formulas.ts](file:///c:/Users/黃威齊/ai-asset/shared/src/formulas.ts)
保留既有 `FALLBACK_EXCHANGE_RATES`、`getMarketCurrency`、`formatQuerySymbol`、`resolveExchangeRate`、`calculateUnrealizedMetrics`、`calculateSecurityValuation`、`calculateGeneralAssetValuation`、`calculateDashboardSummary`，新增：
- `formatYahooSymbol(market: MarketCode, symbol: string): string`：將代號轉為 Yahoo Finance 查詢格式（`TW` → `${trimmed}.TW`，`HK` → `${trimmed.padStart(4, "0")}.HK`，`JP` → `${trimmed}.T`，`US` → `${trimmed}`）。
- `attachPortfolioShares(securities, generalAssets, totalAssetsTwd)`：計算每筆資產之 `portfolioShare`（當 `totalAssetsTwd <= 0` 時回傳 `0`，避免除零）。
- `calculateTotalUnrealizedReturnRate(securities, generalAssets): number | null`：對齊《算式與演算法說明文件》第 5 節，僅計入有填寫成本且成本 `> 0` 之部位，回傳 `(總對應市值 - 總成本) / 總成本`；無有效成本部位時回傳 `null`。
- `calculateSnapshotAnalytics(snapshots: ReadonlyArray<MonthlySnapshot>): SnapshotAnalytics`：依日期升序計算：
  - `momGrowthRate`：`(最新快照總資產 - 前一期快照總資產) / 前一期快照總資產`（不足 2 筆或前期 `<= 0` 回傳 `null`）。
  - `maxDrawdown`：歷程中 `(當月淨值 - 截至當月歷史最高淨值) / 截至當月歷史最高淨值` 之最小值（不足 2 筆或峰值 `<= 0` 回傳 `null`）。
  - `cagr`：當首尾快照間隔天數 `>= 365` 天且期初淨值 `> 0` 時，計算 `(期末淨值 / 期初淨值) ** (1 / (days / 365)) - 1`，否則回傳 `null`。

#### [MODIFY] [formulas.test.ts](file:///c:/Users/黃威齊/ai-asset/shared/tests/formulas.test.ts)
新增單元測試覆蓋 `formatYahooSymbol`、`attachPortfolioShares`、`calculateTotalUnrealizedReturnRate` 與 `calculateSnapshotAnalytics`（含未滿 1 年 `cagr === null` 與滿 1 年計算驗證、除零防護）。

---

### 2. 後端服務、SQLite 儲存與公開報價降級（`server/`）

僅使用單一 `TypeScript (Node.js)` 後端與內建 `node:sqlite`，遵循 [ADR-0002](file:///c:/Users/黃威齊/ai-asset/docs/adr/0002-tech-stack-and-boundaries.md) 目錄邊界。

#### [NEW] [db.ts](file:///c:/Users/黃威齊/ai-asset/server/src/db.ts)
建立 `AssetRepository` 類別封裝 `node:sqlite` 的 `DatabaseSync`：
- 啟動時自動建立父目錄（非 `:memory:` 時）並執行 `CREATE TABLE IF NOT EXISTS`：
  - `securities`（`id`, `name`, `market`, `symbol`, `shares`, `fallback_price`, `average_cost`, `note`, `updated_at`）
  - `general_assets`（`id`, `name`, `category`, `currency`, `cost_original`, `value_original`, `updated_at`, `note`）
  - `liabilities`（`id`, `name`, `amount_twd`, `note`, `updated_at`）
  - `monthly_snapshots`（`id`, `snapshot_date UNIQUE`, `total_assets_twd`, `securities_twd`, `real_and_movable_twd`, `funds_and_cash_twd`, `net_worth_twd`, `created_at`）
  - `fx_cache`（`currency PRIMARY KEY`, `rate`, `fetched_at`）
  - `quote_cache`（`cache_key PRIMARY KEY`, `price`, `fetched_at`）
- 提供完整 CRUD 方法、快取讀寫、`seedVerificationSample()`（於空資料庫或使用者觸發時寫入 2026-12-24 驗算範例 4 檔證券 + 4 筆一般資產），以及 `getBackupPayload()`。

#### [NEW] [quotes.ts](file:///c:/Users/黃威齊/ai-asset/server/src/quotes.ts)
實作免金鑰公開報價與匯率抓取服務（支援注入 `fetchFn` 以利離線／失敗單元測試）：
- `fetchYahooPrice(yahooSymbol: string, fetchFn?: typeof fetch): Promise<number | null>`：呼叫 `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?range=1d&interval=1d`（逾時 5000ms，取 `chart.result[0].meta.regularMarketPrice`）。
- 針對 `TW` 市場若 `.TW` 查無有效價格，自動嘗試 `.TWO`（台灣上櫃標的）；若仍失敗或逾時，安全回傳 `null`（不拋出未捕獲例外）。
- `refreshMarketData(repo, holdings, fetchFn)`：並行抓取 `USDTWD=X`、`HKDTWD=X`、`JPYTWD=X` 匯率與所有持股報價，成功者寫入 `fx_cache` / `quote_cache`，失敗者保留既有備援邏輯（不覆寫有效快取為 `null`）。

#### [NEW] [validation.ts](file:///c:/Users/黃威齊/ai-asset/server/src/validation.ts)
提供嚴格請求體解析與欄位驗證函式（失敗拋出含欄位說明的 `ValidationError` 並回傳 HTTP `400`）：
- 驗證必填字串、合法 `MarketCode` / `GeneralAssetCategory` / `CurrencyCode`、有限非負數值（`shares >= 0`, `valueOriginal >= 0`, `amountTwd >= 0`, nullable 成本與備援價 `>= 0`）、`YYYY-MM-DD` 日期格式與正整數路徑 `:id`。

#### [MODIFY] [index.ts](file:///c:/Users/黃威齊/ai-asset/server/src/index.ts)
重構 `createServer(options?: { dbPath?: string; fetchFn?: typeof fetch })` 並實作完整 REST API 與靜態資源服務（`dist/web` 存在時提供前端靜態頁）：
- `GET /api/health` → `200 { status: "ok" }`
- `GET /api/dashboard` → `200 DashboardResponse`（讀取 SQLite 資產與快取報價，透過 `shared/src/formulas.ts` 計算完整指標）
- `POST /api/quotes/refresh` → `200 DashboardResponse`（即時抓取匯率與股價並回傳最新儀表板資料）
- `POST /api/securities` → `201 SecurityHolding` / `400`
- `PUT /api/securities/:id` → `200 SecurityHolding` / `400` / `404`
- `DELETE /api/securities/:id` → `204` / `404`
- `POST /api/general-assets` → `201 GeneralAsset` / `400`
- `PUT /api/general-assets/:id` → `200 GeneralAsset` / `400` / `404`
- `DELETE /api/general-assets/:id` → `204` / `404`
- `POST /api/liabilities` → `201 LiabilityItem` / `400`
- `PUT /api/liabilities/:id` → `200 LiabilityItem` / `400` / `404`
- `DELETE /api/liabilities/:id` → `204` / `404`
- `POST /api/snapshots` → `201 MonthlySnapshot` / `400`（依目前總覽算式寫入或覆寫指定月份快照）
- `DELETE /api/snapshots/:id` → `204` / `404`
- `POST /api/sample-data` → `201 DashboardResponse`（寫入 2026-12-24 驗算範例資料）
- `GET /api/export/json` → `200`（`Content-Disposition: attachment; filename="ai-asset-backup.json"`）
- `GET /api/export/csv` → `200`（UTF-8 BOM CSV 明細匯出，含證券與一般資產）

#### [NEW] [api.test.ts](file:///c:/Users/黃威齊/ai-asset/server/tests/api.test.ts)
以 `:memory:` SQLite 與模擬 `fetchFn` 驗證所有後端契約：
- 證券／一般資產／負債完整 CRUD 流程（`POST` `201` → `GET /api/dashboard` `200` 讀回核對 → `PUT` `200` → `DELETE` `204` → `404`）。
- 異常輸入驗證（負數股數、空名稱、無效幣別）回傳 `400`。
- 離線降級驗證：模擬 `fetchFn` 拋錯時，`POST /api/quotes/refresh` 仍回傳 `200`，且各筆資產正確標記 `usedFallbackPrice: true` / `usedFallbackRate: true`，總資產無 `NaN`。
- 驗算範例匯入（`POST /api/sample-data` → `201` 總資產 `17,332,130`）、月度快照建立與 JSON/CSV 匯出驗證。

---

### 3. Web 儀表板介面（`web/`）

建立響應式單頁儀表板，僅透過 `fetch("/api/...")` 與後端通訊，不直接引用 `server/`。

#### [NEW] [client.ts](file:///c:/Users/黃威齊/ai-asset/web/src/api/client.ts)
封裝所有 `/api/*` 請求與型別轉換，對非 `2xx` 回應解析後端錯誤訊息並拋出明確錯誤供 UI 提示。

#### [NEW] [KpiCards.tsx](file:///c:/Users/黃威齊/ai-asset/web/src/components/KpiCards.tsx)
呈現總資產價值（TWD）、個人淨資產（TWD）、證券總市值、不動產與動產合計、基金與現金合計、總負債與總未實現報酬率（%）。

#### [NEW] [Charts.tsx](file:///c:/Users/黃威齊/ai-asset/web/src/components/Charts.tsx)
純 SVG + Tailwind CSS 圖表元件：
- `AssetAllocationDonut`：五大資產類別（不動產、動產、證券、基金、現金與存款）圓環圖與圖例佔比。
- `MarketDistributionBar`：證券各市場（`TW`、`US`、`HK`、`JP`）市值分佈直條圖。
- `SnapshotTrendLine`：月度淨值快照走勢折線圖，並顯示 MoM %、區間最大回撤（Max Drawdown）與年化成長率（CAGR，未滿 1 年顯示「資料滿 1 年後啟用」）。

#### [NEW] [SecuritiesSection.tsx](file:///c:/Users/黃威齊/ai-asset/web/src/components/SecuritiesSection.tsx)
證券明細管理介面：
- 表格顯示：名稱、市場／查詢代碼、股數、現價（若為備援價顯示「備援價／離線」徽章）、匯率（含備援標記）、原幣市值、折合台幣市值、折合台幣成本、未實現損益（TWD）、報酬率（%）、佔總資產比例（%）。
- 支援新增／編輯表單（含輸入驗證）與刪除操作。

#### [NEW] [GeneralAssetsSection.tsx](file:///c:/Users/黃威齊/ai-asset/web/src/components/GeneralAssetsSection.tsx)
一般資產管理介面（不動產、動產、基金、現金與存款），支援新增、編輯、刪除與幣別匯率備援標記顯示。

#### [NEW] [LiabilitiesSection.tsx](file:///c:/Users/黃威齊/ai-asset/web/src/components/LiabilitiesSection.tsx)
負債明細管理介面（選用），支援新增、編輯、刪除並即時反映至個人淨資產 KPI。

#### [NEW] [SnapshotsSection.tsx](file:///c:/Users/黃威齊/ai-asset/web/src/components/SnapshotsSection.tsx)
月度快照紀錄與管理面板，支援一鍵留存指定日期快照、檢視歷史明細與刪除單筆快照。

#### [MODIFY] [App.tsx](file:///c:/Users/黃威齊/ai-asset/web/src/App.tsx)
整合頂部工具列（即時更新報價／匯率、載入 2026-12-24 驗算範例、匯出 JSON／CSV、最後更新時間與目前匯率狀態列）、分頁切換（總覽儀表板、證券明細、一般資產、負債明細、月度快照）與全局錯誤／成功通知橫幅。

---

## Verification Plan

### Automated Tests
於專案根目錄依序執行以下指令，全部須以退出碼 `0` 通過，不繞過 Lint 或型別檢查：
```powershell
npm test
npm run lint
npm run build
```
- `npm test`：執行 `shared/tests/formulas.test.ts` 與 `server/tests/*.test.ts`（含 `health.test.ts` 與新增 `api.test.ts`），驗證算式正確性、HTTP 狀態碼（`200`/`201`/`204`/`400`/`404`）、CRUD 寫入後讀回一致性及離線降級邏輯。
- `npm run lint`：驗證全倉 TypeScript 與 React hooks ESLint 規則零錯誤。
- `npm run build`：驗證 `tsconfig.server.json`、`tsconfig.web.json` 嚴格型別檢查與 Vite 前端打包成功。

### Manual Verification
1. 啟動後端 `npm run dev:server` 與前端 `npm run dev:web`，開啟 `http://127.0.0.1:5173`。
2. 確認初始空白狀態下總資產為 `0`，點擊「載入驗算範例資料」，確認總資產顯示 `17,332,130` TWD、證券合計 `3,082,130` TWD，圓環圖與市場直條圖比例正確（台積電 `12.2%`、不動產 `72.1%`）。
3. 點擊「更新報價與匯率」驗證公開報價抓取與備援標記切換；斷網或填入無效代號時應退回備援價且不出現 `NaN`。
4. 新增／編輯／刪除一筆證券、一般資產與負債，重新整理頁面（`F5`）確認資料已持久化於本機 SQLite（`data/assets.db`）。
5. 點擊「記錄月度快照」並驗證折線圖與統計指標呈現；點擊「匯出 JSON」與「匯出 CSV」確認檔案可正常下載。

---

## 文档更新迭代与冲突解决

1. **需要同步更新或新建的倉庫文件清單**：
   - [deployment-guide.md](file:///c:/Users/黃威齊/ai-asset/docs/deployment-guide.md)：實作完成後，補充實際建置與一鍵載入範例資料／匯出備份操作說明（既有本機啟動與驗證指令已相符，僅需微調）。
   - 本次未變更技術棧、目錄邊界或需求定位，無需新建 ADR、修改 `docs/specs/personal-asset-dashboard.md` 或修改 `AGENTS.md` / `CLAUDE.md`。
2. **需要清理的互相矛盾舊句**：
   - 經核對現有文件（`AGENTS.md`、`CLAUDE.md`、`docs/specs/personal-asset-dashboard.md`、`docs/out-of-scope/personal-asset-dashboard.md`、`docs/adr/0001-local-web-dashboard-architecture.md`、`docs/adr/0002-tech-stack-and-boundaries.md`、`docs/deployment-guide.md`）無衝突舊句。
