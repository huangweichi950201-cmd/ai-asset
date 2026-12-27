# ADR-0002：技術棧與目錄邊界定型

- **狀態**：已確認（2026-12-27）
- **背景**：依 [ADR-0001](0001-local-web-dashboard-architecture.md) 確定採用獨立本機 Web 儀表板與本機儲存；考量本機環境已具備 Node.js（v26.15.1）與 npm（11.21.3），且為了維持前後端同語言強型別與對 AI 友好性，進行技術棧定型。
- **決策**：
  1. **Web 前端**：`React + TypeScript + Tailwind CSS`（透過 Vite 建置，位於 `web/`）。
  2. **單一後端**：僅保留一套 `TypeScript (Node.js)` 後端服務（位於 `server/`），負責本機持久化儲存、公開匯率／股價抓取與備援降級邏輯，**不同時上第二套後端**。
  3. **本機資料儲存**：使用 Node.js 內建 `node:sqlite`（儲存於本機 `data/assets.db`，不依賴外部資料庫服務）。
  4. **目錄邊界**：
     - `web/`：前端 UI 與圖表呈現，僅透過 HTTP API 與後端通訊，不直接引用 `server/` 程式碼。
     - `server/`：後端 HTTP API、算式引擎、公開報價抓取與 SQLite 儲存，不引用 `web/` 程式碼。
     - `shared/`：純 TypeScript 型別定義與無副作用之資產估值算式函式，供 `web/` 與 `server/` 共用。
- **影響**：前後端皆為嚴格 TypeScript（`strict: true`），共用單一官方 Lint 工具（ESLint），無隱式魔法與多後端維護成本。
