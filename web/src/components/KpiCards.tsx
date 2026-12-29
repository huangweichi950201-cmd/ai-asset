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
  const cards = [
    {
      label: "總資產價值 (TWD)",
      value: formatTwd(summary.totalAssetsTwd),
      sub: `總未實現報酬率：${formatPercent(totalUnrealizedReturnRate)}`,
      accent: "border-l-4 border-l-indigo-600"
    },
    {
      label: "個人淨資產 (TWD)",
      value: formatTwd(summary.netWorthTwd),
      sub: `總負債：${formatTwd(summary.totalLiabilitiesTwd)}`,
      accent: "border-l-4 border-l-emerald-600"
    },
    {
      label: "證券總市值",
      value: formatTwd(summary.securitiesTotalTwd),
      sub:
        summary.totalAssetsTwd > 0
          ? `佔總資產 ${((summary.securitiesTotalTwd / summary.totalAssetsTwd) * 100).toFixed(1)}%`
          : "佔總資產 0.0%",
      accent: "border-l-4 border-l-sky-600"
    },
    {
      label: "不動產與動產合計",
      value: formatTwd(summary.realAndMovableTotalTwd),
      sub: `不動產 ${formatTwd(summary.categoryBreakdown.不動產)}`,
      accent: "border-l-4 border-l-amber-600"
    },
    {
      label: "基金與現金合計",
      value: formatTwd(summary.fundsAndCashTotalTwd),
      sub: `現金與存款 ${formatTwd(summary.categoryBreakdown.現金與存款)}`,
      accent: "border-l-4 border-l-teal-600"
    }
  ];

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {cards.map((card) => (
        <div
          key={card.label}
          className={`rounded-xl border border-slate-200 bg-white p-4 shadow-sm ${card.accent}`}
        >
          <p className="text-xs font-medium text-slate-500">{card.label}</p>
          <p className="mt-1 text-xl font-bold tracking-tight text-slate-900">
            {card.value}
          </p>
          <p className="mt-1 text-xs text-slate-500">{card.sub}</p>
        </div>
      ))}
    </section>
  );
}
