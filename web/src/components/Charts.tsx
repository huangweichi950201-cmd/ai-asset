import type {
  AssetCategory,
  DashboardSummary,
  MarketCode,
  MonthlySnapshot,
  SnapshotAnalytics
} from "../../../shared/src/types.ts";
import { formatPercent, formatTwd } from "./KpiCards.tsx";

const CATEGORY_COLORS: Record<AssetCategory, string> = {
  不動產: "#003B28",
  動產: "#552221",
  證券: "#14533C",
  基金: "#4D6358",
  現金與存款: "#89C5A8"
};

const MARKET_COLORS: Record<MarketCode, string> = {
  TW: "#003B28",
  US: "#14533C",
  HK: "#4D6358",
  JP: "#89C5A8"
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
  const radius = 60;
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
    <div className="rounded-xl border border-ml-outline-variant bg-ml-surface-lowest p-5">
      <h2 className="font-headline text-lg font-semibold text-ml-on-surface">
        五大資產類別配置
      </h2>

      {/* Editorial Stacked Horizontal Bar */}
      <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-ml-surface-container">
        {total > 0 &&
          segments.map((seg) =>
            seg.ratio > 0 ? (
              <div
                key={seg.category}
                style={{
                  width: `${seg.ratio * 100}%`,
                  backgroundColor: seg.color
                }}
              />
            ) : null
          )}
      </div>

      <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row">
        <div className="relative h-40 w-40 shrink-0">
          <svg viewBox="0 0 168 168" className="h-full w-full -rotate-90">
            <circle
              cx="84"
              cy="84"
              r={radius}
              fill="none"
              stroke="#ECEEEB"
              strokeWidth="20"
            />
            {total > 0 &&
              segments.map((seg) =>
                seg.length > 0 ? (
                  <circle
                    key={seg.category}
                    cx="84"
                    cy="84"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="20"
                    strokeDasharray={`${seg.length} ${circumference - seg.length}`}
                    strokeDashoffset={-seg.offset}
                  />
                ) : null
              )}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[11px] text-ml-on-surface-variant">總資產</span>
            <span className="font-mono text-xs font-semibold text-ml-on-surface tabular-nums">
              {formatTwd(total)}
            </span>
          </div>
        </div>

        <ul className="w-full space-y-2.5 text-xs">
          {segments.map((seg) => (
            <li
              key={seg.category}
              className="flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2 text-ml-on-surface">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: seg.color }}
                />
                {seg.category}
              </span>
              <span className="font-mono font-medium text-ml-on-surface tabular-nums">
                {(seg.ratio * 100).toFixed(1)}% · {formatTwd(seg.value)}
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
    <div className="rounded-xl border border-ml-outline-variant bg-ml-surface-lowest p-5">
      <h2 className="font-headline text-lg font-semibold text-ml-on-surface">
        證券市場分佈
      </h2>
      <div className="mt-4 space-y-4">
        {markets.map((market) => {
          const val = summary.marketBreakdown[market];
          const widthPct =
            summary.securitiesTotalTwd > 0 ? (val / maxVal) * 100 : 0;
          const share =
            summary.securitiesTotalTwd > 0
              ? (val / summary.securitiesTotalTwd) * 100
              : 0;

          return (
            <div key={market} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-ml-on-surface">
                  {MARKET_LABELS[market]}
                </span>
                <span className="font-mono text-ml-on-surface tabular-nums">
                  {formatTwd(val)}{" "}
                  <span className="text-ml-on-surface-variant">
                    ({share.toFixed(1)}%)
                  </span>
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-ml-surface-container">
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
  const width = 760;
  const height = 190;
  const padX = 40;
  const padY = 22;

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
  const firstPoint = points[0];
  const lastPoint = points[points.length - 1];
  const areaPath =
    points.length > 1 && firstPoint && lastPoint
      ? `M ${firstPoint.x} ${height - padY} L ${points
          .map((p) => `${p.x} ${p.y}`)
          .join(" L ")} L ${lastPoint.x} ${height - padY} Z`
      : "";

  return (
    <div className="rounded-xl border border-ml-outline-variant bg-ml-surface-lowest p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-headline text-lg font-semibold text-ml-on-surface">
          月度淨值快照走勢
        </h2>
        <div className="flex flex-wrap gap-4 text-xs text-ml-on-surface-variant">
          <span>
            月增率 (MoM)：
            <strong className="font-mono text-ml-on-surface tabular-nums">
              {formatPercent(analytics.momGrowthRate)}
            </strong>
          </span>
          <span>
            最大回撤 (MDD)：
            <strong className="font-mono text-ml-on-surface tabular-nums">
              {formatPercent(analytics.maxDrawdown)}
            </strong>
          </span>
          <span>
            年化成長率 (CAGR)：
            <strong className="font-mono text-ml-on-surface tabular-nums">
              {analytics.cagr === null
                ? "資料滿 1 年後啟用"
                : formatPercent(analytics.cagr)}
            </strong>
          </span>
        </div>
      </div>

      {ordered.length === 0 ? (
        <p className="mt-6 rounded-lg bg-ml-surface-low py-6 text-center text-sm text-ml-on-surface-variant">
          尚無月度快照紀錄，可於「月度快照」分頁留存第一筆總資產快照。
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-48 w-full min-w-[420px]"
          >
            <defs>
              <linearGradient id="mlAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#14533C" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#14533C" stopOpacity="0.0" />
              </linearGradient>
            </defs>
            <line
              x1={padX}
              y1={24}
              x2={width - padX}
              y2={24}
              stroke="#BFC9C2"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <line
              x1={padX}
              y1={(height - padY + 24) / 2}
              x2={width - padX}
              y2={(height - padY + 24) / 2}
              stroke="#BFC9C2"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <line
              x1={padX}
              y1={height - padY}
              x2={width - padX}
              y2={height - padY}
              stroke="#BFC9C2"
              strokeWidth="1"
            />
            {areaPath && <path d={areaPath} fill="url(#mlAreaGrad)" />}
            {points.length > 1 && (
              <polyline
                fill="none"
                stroke="#003B28"
                strokeWidth="2.5"
                strokeLinecap="round"
                points={polylinePoints}
              />
            )}
            {points.map((p) => (
              <g key={p.snap.id}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r="4.5"
                  fill="#003B28"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
                <text
                  x={p.x}
                  y={height - 5}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#404943"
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
