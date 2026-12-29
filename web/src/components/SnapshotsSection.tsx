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

      <section className="rounded-xl border border-ml-outline-variant bg-ml-surface-lowest p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-lg font-semibold text-ml-on-surface">
              月度快照紀錄
            </h2>
            <p className="text-xs text-ml-on-surface-variant">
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
              className="rounded-md border border-ml-outline-variant bg-ml-surface-lowest px-2.5 py-1.5 text-xs focus:border-ml-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-ml-primary px-3.5 py-2 text-xs font-medium text-ml-on-primary transition-colors hover:bg-ml-primary-container disabled:opacity-50"
            >
              {saving ? "記錄中..." : "記錄月度快照"}
            </button>
          </form>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-ml-outline-variant text-ml-on-surface-variant">
                <th className="py-2.5 pr-3 font-medium">快照日期</th>
                <th className="py-2.5 pr-3 text-right font-medium">總資產</th>
                <th className="py-2.5 pr-3 text-right font-medium">個人淨資產</th>
                <th className="py-2.5 pr-3 text-right font-medium">證券</th>
                <th className="py-2.5 pr-3 text-right font-medium">不動產與動產</th>
                <th className="py-2.5 pr-3 text-right font-medium">基金與現金</th>
                <th className="py-2.5 text-right font-medium">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ml-surface-container">
              {snapshots.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-ml-on-surface-variant">
                    尚未留存月度快照
                  </td>
                </tr>
              ) : (
                snapshots.map((snap) => (
                  <tr key={snap.id} className="transition-colors hover:bg-ml-surface-low">
                    <td className="py-3 pr-3 font-mono font-medium text-ml-on-surface">
                      {snap.snapshotDate}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono font-semibold tabular-nums">
                      {formatTwd(snap.totalAssetsTwd)}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono tabular-nums text-ml-positive">
                      {formatTwd(snap.netWorthTwd)}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono tabular-nums">
                      {formatTwd(snap.securitiesTwd)}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono tabular-nums">
                      {formatTwd(snap.realAndMovableTwd)}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono tabular-nums">
                      {formatTwd(snap.fundsAndCashTwd)}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void handleDelete(snap.id)}
                        className="font-medium text-ml-negative hover:underline"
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
