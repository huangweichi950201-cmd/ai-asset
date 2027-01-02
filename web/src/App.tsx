import { useCallback, useEffect, useState } from "react";
import type { DashboardResponse } from "../../shared/src/types.ts";
import { apiClient, IS_DEMO_MODE } from "./api/client.ts";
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
      setNoticeMsg(
        IS_DEMO_MODE
          ? "目前為線上展示模式，瀏覽器無法直連即時報價 API，已使用基準備援價與備援匯率"
          : "已嘗試更新即時報價與匯率（無法抓取項目已自動採用備援值）"
      );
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
      setNoticeMsg(
        IS_DEMO_MODE
          ? "已重設為 2026-12-24 驗算範例資料（含 3 期月度快照）"
          : "已載入 2026-12-24 驗算範例資料（總資產 17,332,130 TWD）"
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "載入範例資料失敗");
    } finally {
      setLoadingSample(false);
    }
  };

  return (
    <div className="min-h-screen bg-ml-surface text-ml-on-surface">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-4 py-6 sm:px-8">
        {/* Top Editorial Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-ml-outline-variant pb-4">
          <div className="flex items-center gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ml-primary text-ml-on-primary">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-5 w-5"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 12V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5Zm0 0h-5a2 2 0 0 0 0 4h5v-4Z"
                />
              </svg>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-headline text-2xl font-bold tracking-tight text-ml-on-surface">
                  個人資產總覽
                </h1>
                <span className="inline-flex items-center rounded-full bg-ml-secondary-container px-2.5 py-0.5 text-xs font-medium text-ml-on-secondary-container">
                  {IS_DEMO_MODE ? "線上展示模式 · 範例資料" : "本機離線儲存"}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-ml-on-surface-variant">
                基準幣別 TWD
                {data && (
                  <span className="font-mono">
                    {" "}
                    · USD {data.exchangeRates.rates.USD.toFixed(4)}
                    {data.exchangeRates.usedFallback.USD ? " (備援)" : ""} · HKD{" "}
                    {data.exchangeRates.rates.HKD.toFixed(4)}
                    {data.exchangeRates.usedFallback.HKD ? " (備援)" : ""} · JPY{" "}
                    {data.exchangeRates.rates.JPY.toFixed(4)}
                    {data.exchangeRates.usedFallback.JPY ? " (備援)" : ""}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRefreshQuotes()}
              disabled={refreshing}
              className="rounded-lg bg-ml-primary px-3.5 py-2 text-xs font-medium text-ml-on-primary transition-colors hover:bg-ml-primary-container disabled:opacity-50"
            >
              {refreshing ? "更新中..." : "更新報價與匯率"}
            </button>
            <button
              type="button"
              onClick={() => void handleLoadSample()}
              disabled={loadingSample}
              className="rounded-lg border border-ml-outline-variant bg-ml-surface-lowest px-3 py-2 text-xs font-medium text-ml-on-surface transition-colors hover:bg-ml-surface-container disabled:opacity-50"
            >
              {loadingSample
                ? "載入中..."
                : IS_DEMO_MODE
                  ? "重設驗算範例資料"
                  : "載入驗算範例資料"}
            </button>
            <button
              type="button"
              onClick={() => apiClient.exportJson()}
              className="rounded-lg border border-ml-outline-variant bg-ml-surface-lowest px-3 py-2 text-xs font-medium text-ml-on-surface transition-colors hover:bg-ml-surface-container"
            >
              匯出 JSON
            </button>
            <button
              type="button"
              onClick={() => apiClient.exportCsv()}
              className="rounded-lg border border-ml-outline-variant bg-ml-surface-lowest px-3 py-2 text-xs font-medium text-ml-on-surface transition-colors hover:bg-ml-surface-container"
            >
              匯出 CSV
            </button>
          </div>
        </header>

        {/* Editorial Segmented Navigation */}
        <nav
          className="inline-flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-ml-outline-variant bg-ml-surface-container p-1"
          aria-label="儀表板分頁"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                tab === t.id
                  ? "bg-ml-surface-lowest text-ml-primary shadow-sm"
                  : "text-ml-on-surface-variant hover:text-ml-on-surface"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {errorMsg && (
          <div className="flex items-center justify-between rounded-lg border border-ml-negative/30 bg-ml-error-container px-4 py-2.5 text-xs text-ml-on-error-container">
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
          <div className="flex items-center justify-between rounded-lg border border-ml-outline-variant bg-ml-secondary-container px-4 py-2.5 text-xs text-ml-primary">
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
          <div className="rounded-xl border border-ml-outline-variant bg-ml-surface-lowest p-10 text-center text-sm text-ml-on-surface-variant">
            載入資產資料中...
          </div>
        ) : (
          <main className="space-y-6">
            <KpiCards
              summary={data.summary}
              totalUnrealizedReturnRate={data.totalUnrealizedReturnRate}
            />

            {tab === "overview" && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="space-y-6 lg:col-span-8">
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
                <aside className="space-y-6 lg:col-span-4">
                  <AssetAllocationDonut summary={data.summary} />
                  <MarketDistributionBar summary={data.summary} />
                  <LiabilitiesSection
                    items={data.liabilities}
                    onChanged={loadDashboard}
                    onError={setErrorMsg}
                  />
                </aside>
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
          </main>
        )}
      </div>
    </div>
  );
}
