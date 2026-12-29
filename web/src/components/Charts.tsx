import type {
  AssetCategory,
  DashboardSummary,
  MarketCode,
  MonthlySnapshot,
  SnapshotAnalytics
} from "../../../shared/src/types.ts";
import { formatPercent, formatTwd } from "./KpiCards.tsx";

const CATEGORY_COLORS: Record<AssetCategory, string> = {
  不動產: "#4f46e5",
  動產: "#f59e0b",
  證券: "#0284c7",
  基金: "#8b5cf6",
  現金與存款: "#10b981"
};

const MARKET_COLORS: Record<MarketCode, string> = {
  TW: "#0284c7",
  US: "#4f46e5",
  HK: "#10b981",
  JP: "#f59e0b"
};

const MARKET_LABELS: Record<MarketCode, string> = {
  TW: "台股 (TW)",
  US: "美股 (US)",
  HK: "港股 (HK)",
  JP: "日股 (JP)"
};

export function AssetAllocationDonut({ summary }: { summary: DashboardSummary }) {
  const categories: AssetCategory[] = [
    "不動產",
    "動產",
    "證券",
    "基金",
    "現金與存款"
  ];
  const total = summary.totalAssetsTwd;
  const radius = 64;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;
  const segments = categories.map((category) => {
    const value = summary.categoryBreakdown[category];
    const ratio = total > 0 ? value / total : 0;
    const length = ratio * circumference;
    const segment = {
      category,
      value,
      ratio,
      length,
      offset: cumulativeOffset,
      color: CATEGORY_COLORS[category]
    };
    cumulativeOffset += length;
    return segment;
  });

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-slate-900">
        五大資產類別配置
      </h2>
      <div className="mt-4 flex flex-col items-center gap-6 sm:flex-row">
        <div className="relative h-44 w-44 shrink-0">
          <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90">
            <circle
              cx="90"
              cy="90"
              r={radius}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="22"
            />
            {total > 0 &&
              segments.map((seg) =>
                seg.length > 0 ? (
                  <circle
                    key={seg.category}
                    cx="90"
                    cy="90"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="22"
                    strokeDasharray={`${seg.length} ${circumference - seg.length}`}
                    strokeDashoffset={-seg.offset}
                  />
                ) : null
              )}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[11px] text-slate-500">總資產</span>
            <span className="text-xs font-bold text-slate-900">
              {formatTwd(total)}
            </span>
          </div>
        </div>

        <ul className="w-full space-y-2 text-sm">
          {segments.map((seg) => (
            <li
              key={seg.category}
              className="flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2 text-slate-700">
                <span
                  className="inline-block h-3 w-3 rounded-sm"
                  style={{ backgroundColor: seg.color }}
                />
                {seg.category}
              </span>
              <span className="font-medium text-slate-900">
                {formatTwd(seg.value)}{" "}
                <span className="text-xs text-slate-500">
                  ({(seg.ratio * 100).toFixed(1)}%)
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function MarketDistributionBar({
  summary
}: {
  summary: DashboardSummary;
}) {
  const markets: MarketCode[] = ["TW", "US", "HK", "JP"];
  const maxVal = Math.max(
    1,
    ...markets.map((m) => summary.marketBreakdown[m])
  );

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-slate-900">
        證券市場分佈
      </h2>
      <div className="mt-5 space-y-4">
        {markets.map((market) => {
          const val = summary.marketBreakdown[market];
          const widthPct = summary.securitiesTotalTwd > 0 ? (val / maxVal) * 100 : 0;
          const share =
            summary.securitiesTotalTwd > 0
              ? (val / summary.securitiesTotalTwd) * 100
              : 0;

          return (
            <div key={market} className="space-y-1">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-slate-700">
                  {MARKET_LABELS[market]}
                </span>
                <span className="text-slate-900">
                  {formatTwd(val)}{" "}
                  <span className="text-xs text-slate-500">
                    ({share.toFixed(1)}%)
                  </span>
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${widthPct}%`,
                    backgroundColor: MARKET_COLORS[market]
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function SnapshotTrendLine({
  snapshots,
  analytics
}: {
  snapshots: ReadonlyArray<MonthlySnapshot>;
  analytics: SnapshotAnalytics;
}) {
  const width = 640;
  const height = 220;
  const padX = 48;
  const padY = 24;

  const ordered = [...snapshots].sort((a, b) =>
    a.snapshotDate.localeCompare(b.snapshotDate)
  );

  const values = ordered.map((s) => s.totalAssetsTwd);
  const minVal = values.length > 0 ? Math.min(...values) * 0.95 : 0;
  const maxVal = values.length > 0 ? Math.max(...values) * 1.05 : 1;
  const range = Math.max(1, maxVal - minVal);

  const points = ordered.map((snap, index) => {
    const x =
      ordered.length === 1
        ? width / 2
        : padX + (index / (ordered.length - 1)) * (width - padX * 2);
    const y =
      height -
      padY -
      ((snap.totalAssetsTwd - minVal) / range) * (height - padY * 2);
    return { x, y, snap };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-base font-semibold text-slate-900">
          月度淨值快照走勢
        </h2>
        <div className="flex flex-wrap gap-4 text-xs text-slate-600">
          <span>
            月增率 (MoM)：
            <strong className="text-slate-900">
              {formatPercent(analytics.momGrowthRate)}
            </strong>
          </span>
          <span>
            最大回撤 (MDD)：
            <strong className="text-slate-900">
              {formatPercent(analytics.maxDrawdown)}
            </strong>
          </span>
          <span>
            年化成長率 (CAGR)：
            <strong className="text-slate-900">
              {analytics.cagr === null
                ? "資料滿 1 年後啟用"
                : formatPercent(analytics.cagr)}
            </strong>
          </span>
        </div>
      </div>

      {ordered.length === 0 ? (
        <p className="mt-6 text-center text-sm text-slate-500">
          尚無月度快照紀錄，可於「月度快照」分頁留存第一筆總資產快照。
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-52 w-full min-w-[420px]"
          >
            <line
              x1={padX}
              y1={height - padY}
              x2={width - padX}
              y2={height - padY}
              stroke="#cbd5e1"
              strokeWidth="1"
            />
            {points.length > 1 && (
              <polyline
                fill="none"
                stroke="#4f46e5"
                strokeWidth="2.5"
                points={polylinePoints}
              />
            )}
            {points.map((p) => (
              <g key={p.snap.id}>
                <circle cx={p.x} cy={p.y} r="4.5" fill="#4f46e5" />
                <text
                  x={p.x}
                  y={height - 6}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#64748b"
                >
                  {p.snap.snapshotDate.slice(0, 7)}
                </text>
              </g>
            ))}
          </svg>
        </div>
      )}
    </div>
  );
}
