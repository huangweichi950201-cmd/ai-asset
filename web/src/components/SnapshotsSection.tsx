import { useState, type FormEvent } from "react";
import type {
  MonthlySnapshot,
  SnapshotAnalytics
} from "../../../shared/src/types.ts";
import { apiClient } from "../api/client.ts";
import { SnapshotTrendLine } from "./Charts.tsx";
import { formatTwd } from "./KpiCards.tsx";

interface SnapshotsSectionProps {
  snapshots: ReadonlyArray<MonthlySnapshot>;
  analytics: SnapshotAnalytics;
  onChanged: () => Promise<void>;
  onError: (message: string) => void;
}

export function SnapshotsSection({
  snapshots,
  analytics,
  onChanged,
  onError
}: SnapshotsSectionProps) {
  const [snapshotDate, setSnapshotDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [saving, setSaving] = useState(false);

  const handleRecord = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiClient.createSnapshot(snapshotDate);
      await onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : "記錄月度快照失敗");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiClient.deleteSnapshot(id);
      await onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : "刪除快照失敗");
    }
  };

  return (
    <div className="space-y-4">
      <SnapshotTrendLine snapshots={snapshots} analytics={analytics} />

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              月度快照紀錄
            </h2>
            <p className="text-xs text-slate-500">
              依當前總覽資產與淨值留存快照；同一日期重複記錄將覆寫更新。
            </p>
          </div>
          <form
            onSubmit={(e) => void handleRecord(e)}
            className="flex items-center gap-2"
          >
            <input
              type="date"
              required
              value={snapshotDate}
              onChange={(e) => setSnapshotDate(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? "記錄中..." : "記錄月度快照"}
            </button>
          </form>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-medium">快照日期</th>
                <th className="py-2 pr-3 text-right font-medium">總資產</th>
                <th className="py-2 pr-3 text-right font-medium">個人淨資產</th>
                <th className="py-2 pr-3 text-right font-medium">證券</th>
                <th className="py-2 pr-3 text-right font-medium">不動產與動產</th>
                <th className="py-2 pr-3 text-right font-medium">基金與現金</th>
                <th className="py-2 text-right font-medium">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {snapshots.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    尚未留存月度快照
                  </td>
                </tr>
              ) : (
                snapshots.map((snap) => (
                  <tr key={snap.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-medium text-slate-900">
                      {snap.snapshotDate}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-medium tabular-nums">
                      {formatTwd(snap.totalAssetsTwd)}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums text-emerald-700">
                      {formatTwd(snap.netWorthTwd)}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">
                      {formatTwd(snap.securitiesTwd)}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">
                      {formatTwd(snap.realAndMovableTwd)}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">
                      {formatTwd(snap.fundsAndCashTwd)}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => void handleDelete(snap.id)}
                        className="text-rose-600 hover:underline"
                      >
                        刪除
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
