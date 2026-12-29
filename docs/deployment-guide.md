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
