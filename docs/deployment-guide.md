# 本機運行與維運指南

本專案為純本機運行之個人資產檢視工具，不對外網開放服務，不需 Docker Compose 或遠端雲端部署。

## 1. 環境變數與資料儲存

- 參考 [.env.example](../.env.example) 建立本機 `.env`（已被 `.gitignore` 排除，切勿提交進 Git）：
  - `HOST=127.0.0.1`（僅綁定本機迴環介面）
  - `PORT=3001`
  - `DB_PATH=data/assets.db`

## 2. 本機啟動與建置

```powershell
npm install
npm run build
npm run dev:server
npm run dev:web
```

- **前端介面入口**：`http://127.0.0.1:5173`
- **後端健康檢查**：`GET http://127.0.0.1:3001/api/health`（預期 HTTP 狀態碼 `200`，回傳 `{"status":"ok"}`）

## 3. 驗證指令

```powershell
npm test
npm run lint
npm run build
```

## 4. 本機資料備份

- 本機資料庫檔案位於 `data/assets.db`（已由 `.gitignore` 排除）。建議定期複製備份或透過應用內「匯出 JSON」／「匯出 CSV」功能留存離線備份。
- 初次使用空白資料庫時，可於儀表板右上角點擊「載入驗算範例資料」建立 2026-12-24 驗算基準配置。

## 5. 線上純前端 Demo 展示版（期末作業／評分連結）

專案支援以 `npm run build:demo` 建置純前端靜態展示版（開啟 `VITE_DEMO_MODE=true`），會自動載入 `2026-12-24` 驗算範例資料與 3 期月度快照，並將所有增刪改操作存於檢視者瀏覽器的 `localStorage`，不會接觸本機 `data/assets.db`。

- **Vercel 部署**：直接匯入此 GitHub 倉庫即可，專案已附 [vercel.json](../vercel.json)（自動使用 `npm run build:demo` 與 `dist/web`）。
- **GitHub Pages 部署**：專案已附 [.github/workflows/deploy-demo.yml](../.github/workflows/deploy-demo.yml)；推送後於 GitHub 倉庫「Settings → Pages → Source」選擇 **GitHub Actions** 即可自動產生公開網址。
