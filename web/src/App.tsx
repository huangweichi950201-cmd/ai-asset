import { useCallback, useEffect, useState } from "react";
import type { DashboardResponse } from "../../shared/src/types.ts";
import { apiClient } from "./api/client.ts";
import {
  AssetAllocationDonut,
  MarketDistributionBar,
  SnapshotTrendLine
} from "./components/Charts.tsx";
import { GeneralAssetsSection } from "./components/GeneralAssetsSection.tsx";
import { KpiCards } from "./components/KpiCards.tsx";
import { LiabilitiesSection } from "./components/LiabilitiesSection.tsx";
import { SecuritiesSection } from "./components/SecuritiesSection.tsx";
import { SnapshotsSection } from "./components/SnapshotsSection.tsx";

type TabId = "overview" | "securities" | "general" | "liabilities" | "snapshots";

const TABS: Array<{ id: TabId; label: string }> = [
  { id: "overview", label: "總覽儀表板" },
  { id: "securities", label: "證券明細" },
  { id: "general", label: "一般資產" },
  { id: "liabilities", label: "負債明細" },
  { id: "snapshots", label: "月度快照" }
];

export function App() {
  const [tab, setTab] = useState<TabId>("overview");
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await apiClient.getDashboard();
      setData(res);
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "無法載入儀表板資料");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleRefreshQuotes = async () => {
    setRefreshing(true);
    setNoticeMsg(null);
    try {
      const res = await apiClient.refreshQuotes();
      setData(res);
      setErrorMsg(null);
      setNoticeMsg("已嘗試更新即時報價與匯率（無法抓取項目已自動採用備援值）");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "更新報價失敗");
    } finally {
      setRefreshing(false);
    }
  };

  const handleLoadSample = async () => {
    setLoadingSample(true);
    setNoticeMsg(null);
    try {
      const res = await apiClient.loadSampleData();
      setData(res);
      setErrorMsg(null);
      setNoticeMsg("已載入 2026-12-24 驗算範例資料（總資產 17,332,130 TWD）");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "載入範例資料失敗");
    } finally {
      setLoadingSample(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              個人資產總覽
            </h1>
            <p className="text-xs text-slate-500">
              本機獨立運行 · 基準幣別 TWD
              {data && (
                <>
                  {" "}
                  · USD {data.exchangeRates.rates.USD.toFixed(4)}
                  {data.exchangeRates.usedFallback.USD ? " (備援)" : ""} · HKD{" "}
                  {data.exchangeRates.rates.HKD.toFixed(4)}
                  {data.exchangeRates.usedFallback.HKD ? " (備援)" : ""} · JPY{" "}
                  {data.exchangeRates.rates.JPY.toFixed(4)}
                  {data.exchangeRates.usedFallback.JPY ? " (備援)" : ""}
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRefreshQuotes()}
              disabled={refreshing}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {refreshing ? "更新中..." : "更新報價與匯率"}
            </button>
            <button
              type="button"
              onClick={() => void handleLoadSample()}
              disabled={loadingSample}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              {loadingSample ? "載入中..." : "載入驗算範例資料"}
            </button>
            <a
              href="/api/export/json"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              匯出 JSON
            </a>
            <a
              href="/api/export/csv"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              匯出 CSV
            </a>
          </div>
        </div>

        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`border-b-2 px-3 py-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                tab === t.id
                  ? "border-indigo-600 text-indigo-600"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {errorMsg && (
          <div className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="ml-4 font-medium underline"
            >
              關閉
            </button>
          </div>
        )}

        {noticeMsg && (
          <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
            <span>{noticeMsg}</span>
            <button
              type="button"
              onClick={() => setNoticeMsg(null)}
              className="ml-4 font-medium underline"
            >
              關閉
            </button>
          </div>
        )}

        {loading || !data ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            載入資產資料中...
          </div>
        ) : (
          <>
            <KpiCards
              summary={data.summary}
              totalUnrealizedReturnRate={data.totalUnrealizedReturnRate}
            />

            {tab === "overview" && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <AssetAllocationDonut summary={data.summary} />
                  <MarketDistributionBar summary={data.summary} />
                </div>
                <SnapshotTrendLine
                  snapshots={data.snapshots}
                  analytics={data.analytics}
                />
                <SecuritiesSection
                  items={data.securities}
                  onChanged={loadDashboard}
                  onError={setErrorMsg}
                />
                <GeneralAssetsSection
                  items={data.generalAssets}
                  onChanged={loadDashboard}
                  onError={setErrorMsg}
                />
              </div>
            )}

            {tab === "securities" && (
              <SecuritiesSection
                items={data.securities}
                onChanged={loadDashboard}
                onError={setErrorMsg}
              />
            )}

            {tab === "general" && (
              <GeneralAssetsSection
                items={data.generalAssets}
                onChanged={loadDashboard}
                onError={setErrorMsg}
              />
            )}

            {tab === "liabilities" && (
              <LiabilitiesSection
                items={data.liabilities}
                onChanged={loadDashboard}
                onError={setErrorMsg}
              />
            )}

            {tab === "snapshots" && (
              <SnapshotsSection
                snapshots={data.snapshots}
                analytics={data.analytics}
                onChanged={loadDashboard}
                onError={setErrorMsg}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
