# ADR-0001：採用獨立本機 Web 儀表板與本機儲存架構

- **狀態**：已確認（2026-12-27）
- **背景**：專案原有兩份文件（`Personal Asset Formulas.md`、`Personal Asset Implementation.md`）以 Google 試算表免架站架構為前提設計，但在第 1 輪需求確認（A3）中，使用者明確決定改為「獨立的本機 Web 儀表板應用（不依賴 Google 試算表）」，並於第 2 輪（A4）確認資料留存於本機檔案或 SQLite 資料庫。
- **決策**：
  1. 以本機啟動的 Web 應用程式作為主要載體，實作原文件定義的五大類資產彙總、匯率換算、證券估值、損益計算與月度快照功能。
  2. 資料持久化採用專案本機檔案或 SQLite 資料庫，不依賴外部雲端資料庫或 Google Sheets API。
  3. 原有 `docs/Personal Asset Formulas.md` 與 `docs/Personal Asset Implementation.md` 保留不改，作為核心算式與驗算數據基準。
- **影響**：後續架構設計、測試與部署維運將圍繞本機 Web 應用（含本地資料庫/檔案儲存與公開報價抓取降級機制）展開；若未來需改回雲端部署，需另外引入認證與儲存遷移層。
