import type { DashboardSummary } from "../../../shared/src/types.ts";

interface KpiCardsProps {
  summary: DashboardSummary;
  totalUnrealizedReturnRate: number | null;
}

export function formatTwd(value: number): string {
  return new Intl.NumberFormat("zh-TW", {
    style: "currency",
    currency: "TWD",
    maximumFractionDigits: 0
  }).format(Math.round(value));
}

export function formatPercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) {
    return "—";
  }
  return `${(value * 100).toFixed(2)}%`;
}

export function KpiCards({ summary, totalUnrealizedReturnRate }: KpiCardsProps) {
  const subCards = [
    {
      label: "證券總市值",
      value: formatTwd(summary.securitiesTotalTwd),
      sub:
        summary.totalAssetsTwd > 0
          ? `佔總資產 ${((summary.securitiesTotalTwd / summary.totalAssetsTwd) * 100).toFixed(1)}%`
          : "佔總資產 0.0%"
    },
    {
      label: "不動產與動產合計",
      value: formatTwd(summary.realAndMovableTotalTwd),
      sub: `不動產 ${formatTwd(summary.categoryBreakdown.不動產)} · 動產 ${formatTwd(summary.categoryBreakdown.動產)}`
    },
    {
      label: "基金與現金合計",
      value: formatTwd(summary.fundsAndCashTotalTwd),
      sub: `基金 ${formatTwd(summary.categoryBreakdown.基金)} · 現金 ${formatTwd(summary.categoryBreakdown.現金與存款)}`
    }
  ];

  return (
    <section className="space-y-4">
      {/* Editorial Hero Net Worth Card */}
      <div className="rounded-xl border border-ml-outline-variant bg-ml-surface-lowest p-6">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-ml-on-surface-variant">
              個人淨資產總額（總資產 − 總負債）
            </p>
            <div className="flex flex-wrap items-baseline gap-3">
              <p className="font-headline text-3xl font-bold tracking-tight text-ml-on-surface tabular-nums sm:text-4xl">
                {formatTwd(summary.netWorthTwd)}
              </p>
              <span className="inline-flex items-center rounded-full bg-ml-secondary-container px-3 py-1 font-mono text-xs font-semibold text-ml-primary tabular-nums">
                總未實現報酬率：{formatPercent(totalUnrealizedReturnRate)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-6 text-right">
            <div>
              <p className="text-xs text-ml-on-surface-variant">總資產價值</p>
              <p className="mt-0.5 font-mono text-lg font-semibold text-ml-on-surface tabular-nums">
                {formatTwd(summary.totalAssetsTwd)}
              </p>
            </div>
            <div className="h-9 w-px bg-ml-outline-variant" />
            <div>
              <p className="text-xs text-ml-on-surface-variant">總負債</p>
              <p
                className={`mt-0.5 font-mono text-lg font-semibold tabular-nums ${
                  summary.totalLiabilitiesTwd > 0
                    ? "text-ml-negative"
                    : "text-ml-on-surface"
                }`}
              >
                {formatTwd(summary.totalLiabilitiesTwd)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 3 Sub-Category Editorial Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {subCards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-ml-outline-variant bg-ml-surface-low p-4"
          >
            <p className="text-xs font-medium text-ml-on-surface-variant">
              {card.label}
            </p>
            <p className="mt-1 font-mono text-xl font-semibold text-ml-on-surface tabular-nums">
              {card.value}
            </p>
            <p className="mt-1 text-xs text-ml-on-surface-variant">{card.sub}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
