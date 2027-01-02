# 個人資產總覽（Personal Asset Dashboard）

一款專為單人使用設計的個人資產盤點與投資檢視 Web 儀表板，採用「晨曦帳本」編輯極簡風格。支援 **五大類資產（不動產、動產、證券、基金、現金與存款）**、多市場證券（`TW`、`US`、`HK`、`JP`）統一換算新台幣（`TWD`），並內建 **離線備援降級機制** 與 **月度淨值快照統計**。

> **線上展示版（含範例資料，可直接點開操作）**
> https://huangweichi950201-cmd.github.io/ai-asset/
>
> 展示版預設載入 `2026-12-24` 驗算範例資料與 3 期月度快照；所有新增／編輯／刪除僅保存在瀏覽器 `localStorage` 中，可隨時點擊「重設驗算範例資料」還原。

---

## 核心功能

- **總覽儀表板 KPI**：即時彙總個人淨資產、總資產價值、總負債、證券總市值、不動產與動產合計、基金與現金合計及總未實現報酬率。
- **跨市場證券估值與備援降級**：
  - 支援台股（自動相容 `.TW` / `.TWO` 上市櫃）、美股、港股與日股。
  - 透過 Yahoo Finance 免金鑰公開 API 自動更新股價與 `USD`/`HKD`/`JPY` 對 `TWD` 匯率。
  - 連線失敗或冷門標的無報價時，自動退回「手動備援價」與「基準備援匯率」，並於介面標記 `使用備援價／離線` 或 `備援匯率`，避免 `NaN` / `Infinity`。
- **純 SVG 視覺化圖表（零外部圖表依賴）**：
  - 五大資產類別配置圓環圖與堆疊比例條
  - 證券市場分佈長條圖
  - 月度淨值快照走勢折線圖（支援 MoM %、區間最大回撤 MDD、滿 1 年自動啟用 CAGR）
- **完整 CRUD 與資料備份**：支援證券、一般資產、負債與月度快照之新增／編輯／刪除，並支援匯出 **JSON** 與 **UTF-8 CSV** 備份。
- **雙運行模式**：
  - **本機完整版**：`Node.js` + `node:sqlite`（`data/assets.db`），僅綁定 `127.0.0.1`，支援即時報價抓取與本機持久化。
  - **純前端展示版**：以 `npm run build:demo` 建置，透過瀏覽器 `localStorage` 運行，適合靜態託管（GitHub Pages / Vercel）展示。

---

## 系統架構

```mermaid
flowchart LR
  Web["web/ (React + Tailwind CSS v4 + Pure SVG)"] -->|HTTP /api/*| Server["server/ (Node.js HTTP API)"]
  Web -.->|VITE_DEMO_MODE=true| Demo["localStorage (線上展示版)"]
  Server -->|node:sqlite| DB[("data/assets.db")]
  Server -->|HTTPS| Yahoo["Yahoo Finance v8 API"]
  Yahoo -.->|離線／失敗降級| Fallback["手動備援價 & 基準備援匯率"]
  Shared["shared/ (TypeScript 型別與純算式)"] --> Web
  Shared --> Server
```

| 目錄 | 職責 |
| :--- | :--- |
| `shared/` | 前後端共用之嚴格 TypeScript 型別定義與無副作用資產估值／統計公式 |
| `server/` | Node.js HTTP API、`node:sqlite` 儲存層、Yahoo Finance 報價抓取與請求驗證 |
| `web/` | React 19 + Vite + Tailwind CSS v4 前端介面、純 SVG 圖表與線上 Demo 模式資料層 |
| `docs/` | 需求規格、明確不做範圍、ADR 架構決策、算式驗算基準與維運指南 |

---

## 快速開始

### 環境需求
- Node.js `22+`（專案本機驗證環境使用 Node.js `26`，內建 `node:sqlite`）
- npm

### 1. 安裝依賴與建置

```bash
npm install
npm run build
```

### 2. 本機啟動

**單一指令啟動（正式建置版）：**

```bash
npm run dev:server
```

開啟瀏覽器前往 `http://127.0.0.1:3001`（初次空白啟動可點右上角「載入驗算範例資料」體驗完整數據）。

**開發模式（支援前端熱重載）：**

```bash
# 終端機 1（後端 API）
npm run dev:server

# 終端機 2（前端 Vite）
npm run dev:web
```

開啟瀏覽器前往 `http://127.0.0.1:5173`。

### 3. 建置純前端 Demo 展示版

```bash
npm run build:demo
```

產出之靜態檔案位於 `dist/web/`，可直接部署至 Vercel 或透過 GitHub Actions 自動部署至 GitHub Pages。

---

## 驗證指令

```bash
npm test      # 執行 shared 與 server 單元／整合測試
npm run lint  # 執行 ESLint 全倉檢查
npm run build # 嚴格 TypeScript 型別檢查與 Vite 前端打包
```

---

## 隱私與資安說明

- 本機資料庫檔案 `data/assets.db`（以及 `*.db`、`.env`、金鑰檔案）皆已於 `.gitignore` 排除，不會進入 Git 追蹤或推送到遠端。
- 本機服務預設僅監聽迴環介面 `127.0.0.1`，不對外網開放。
- 專案與線上 Demo 所含數據皆為 `2026-12-24` 公開驗算範例配置，不包含真實個人財務資料。

---

## 相關文件

- 算式與驗算口徑基準：[Personal Asset Formulas.md](docs/Personal%20Asset%20Formulas.md)
- 需求規格：[personal-asset-dashboard.md](docs/specs/personal-asset-dashboard.md)
- 明確不做範圍：[personal-asset-dashboard.md](docs/out-of-scope/personal-asset-dashboard.md)
- 架構決策：[ADR-0001](docs/adr/0001-local-web-dashboard-architecture.md) · [ADR-0002](docs/adr/0002-tech-stack-and-boundaries.md)
- 本機運行與部署指南：[deployment-guide.md](docs/deployment-guide.md)
