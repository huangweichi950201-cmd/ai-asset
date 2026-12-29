import { useState, type FormEvent } from "react";
import type {
  CreateSecurityInput,
  MarketCode,
  SecurityValuation
} from "../../../shared/src/types.ts";
import { apiClient } from "../api/client.ts";
import { formatPercent, formatTwd } from "./KpiCards.tsx";

interface SecuritiesSectionProps {
  items: ReadonlyArray<SecurityValuation>;
  onChanged: () => Promise<void>;
  onError: (message: string) => void;
}

interface SecurityFormState {
  name: string;
  market: MarketCode;
  symbol: string;
  shares: string;
  fallbackPrice: string;
  averageCost: string;
  note: string;
}

const EMPTY_FORM: SecurityFormState = {
  name: "",
  market: "TW",
  symbol: "",
  shares: "",
  fallbackPrice: "",
  averageCost: "",
  note: ""
};

export function SecuritiesSection({
  items,
  onChanged,
  onError
}: SecuritiesSectionProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<SecurityFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEdit = (item: SecurityValuation) => {
    setEditingId(item.holding.id);
    setForm({
      name: item.holding.name,
      market: item.holding.market,
      symbol: item.holding.symbol,
      shares: String(item.holding.shares),
      fallbackPrice:
        item.holding.fallbackPrice === null
          ? ""
          : String(item.holding.fallbackPrice),
      averageCost:
        item.holding.averageCost === null
          ? ""
          : String(item.holding.averageCost),
      note: item.holding.note
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const shares = Number(form.shares);
    const fallbackPrice =
      form.fallbackPrice.trim() === "" ? null : Number(form.fallbackPrice);
    const averageCost =
      form.averageCost.trim() === "" ? null : Number(form.averageCost);

    if (!form.name.trim() || !form.symbol.trim()) {
      onError("股票名稱與股票代號不可為空");
      return;
    }
    if (!Number.isFinite(shares) || shares < 0) {
      onError("持股股數必須為大於或等於 0 的數字");
      return;
    }
    if (
      fallbackPrice !== null &&
      (!Number.isFinite(fallbackPrice) || fallbackPrice < 0)
    ) {
      onError("手動備援價必須為大於或等於 0 的數字");
      return;
    }
    if (
      averageCost !== null &&
      (!Number.isFinite(averageCost) || averageCost < 0)
    ) {
      onError("平均成本必須為大於或等於 0 的數字");
      return;
    }

    const payload: CreateSecurityInput = {
      name: form.name.trim(),
      market: form.market,
      symbol: form.symbol.trim().toUpperCase(),
      shares,
      fallbackPrice,
      averageCost,
      note: form.note.trim()
    };

    setSaving(true);
    try {
      if (editingId === null) {
        await apiClient.createSecurity(payload);
      } else {
        await apiClient.updateSecurity(editingId, payload);
      }
      setFormOpen(false);
      await onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : "儲存證券失敗");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiClient.deleteSecurity(id);
      await onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : "刪除證券失敗");
    }
  };

  return (
    <section className="rounded-xl border border-ml-outline-variant bg-ml-surface-lowest p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-lg font-semibold text-ml-on-surface">
            證券明細
          </h2>
          <p className="text-xs text-ml-on-surface-variant">
            支援 TW / US / HK / JP 持股，抓不到報價時自動退回手動備援價。
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="rounded-lg bg-ml-primary px-3.5 py-2 text-xs font-medium text-ml-on-primary transition-colors hover:bg-ml-primary-container"
        >
          + 新增持股
        </button>
      </div>

      {formOpen && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-ml-outline-variant bg-ml-surface-low p-4 sm:grid-cols-3 lg:grid-cols-4"
        >
          <label className="text-xs font-medium text-ml-on-surface">
            股票名稱 *
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1 w-full rounded-md border border-ml-outline-variant bg-ml-surface-lowest px-2.5 py-1.5 text-sm focus:border-ml-primary focus:outline-none"
              placeholder="例如：台積電"
            />
          </label>
          <label className="text-xs font-medium text-ml-on-surface">
            市場代碼 *
            <select
              value={form.market}
              onChange={(e) =>
                setForm({ ...form, market: e.target.value as MarketCode })
              }
              className="mt-1 w-full rounded-md border border-ml-outline-variant bg-ml-surface-lowest px-2.5 py-1.5 text-sm focus:border-ml-primary focus:outline-none"
            >
              <option value="TW">TW (台股 / TWD)</option>
              <option value="US">US (美股 / USD)</option>
              <option value="HK">HK (港股 / HKD)</option>
              <option value="JP">JP (日股 / JPY)</option>
            </select>
          </label>
          <label className="text-xs font-medium text-ml-on-surface">
            股票代號 *
            <input
              type="text"
              required
              value={form.symbol}
              onChange={(e) => setForm({ ...form, symbol: e.target.value })}
              className="mt-1 w-full rounded-md border border-ml-outline-variant bg-ml-surface-lowest px-2.5 py-1.5 text-sm focus:border-ml-primary focus:outline-none"
              placeholder="例如：2330 或 VOO"
            />
          </label>
          <label className="text-xs font-medium text-ml-on-surface">
            持股股數 *
            <input
              type="number"
              step="any"
              min="0"
              required
              value={form.shares}
              onChange={(e) => setForm({ ...form, shares: e.target.value })}
              className="mt-1 w-full rounded-md border border-ml-outline-variant bg-ml-surface-lowest px-2.5 py-1.5 text-sm focus:border-ml-primary focus:outline-none"
            />
          </label>
          <label className="text-xs font-medium text-ml-on-surface">
            手動備援價（原幣）
            <input
              type="number"
              step="any"
              min="0"
              value={form.fallbackPrice}
              onChange={(e) =>
                setForm({ ...form, fallbackPrice: e.target.value })
              }
              className="mt-1 w-full rounded-md border border-ml-outline-variant bg-ml-surface-lowest px-2.5 py-1.5 text-sm focus:border-ml-primary focus:outline-none"
            />
          </label>
          <label className="text-xs font-medium text-ml-on-surface">
            平均成本（原幣）
            <input
              type="number"
              step="any"
              min="0"
              value={form.averageCost}
              onChange={(e) =>
                setForm({ ...form, averageCost: e.target.value })
              }
              className="mt-1 w-full rounded-md border border-ml-outline-variant bg-ml-surface-lowest px-2.5 py-1.5 text-sm focus:border-ml-primary focus:outline-none"
            />
          </label>
          <label className="text-xs font-medium text-ml-on-surface sm:col-span-2">
            備註
            <input
              type="text"
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              className="mt-1 w-full rounded-md border border-ml-outline-variant bg-ml-surface-lowest px-2.5 py-1.5 text-sm focus:border-ml-primary focus:outline-none"
            />
          </label>
          <div className="flex items-end gap-2 sm:col-span-3 lg:col-span-4">
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-ml-primary px-4 py-1.5 text-xs font-medium text-ml-on-primary hover:bg-ml-primary-container disabled:opacity-50"
            >
              {saving ? "儲存中..." : editingId === null ? "確認新增" : "儲存變更"}
            </button>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-md border border-ml-outline-variant bg-ml-surface-lowest px-3 py-1.5 text-xs text-ml-on-surface hover:bg-ml-surface-container"
            >
              取消
            </button>
          </div>
        </form>
      )}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-ml-outline-variant text-ml-on-surface-variant">
              <th className="py-2.5 pr-3 font-medium">標的</th>
              <th className="py-2.5 pr-3 font-medium">市場 / 代號</th>
              <th className="py-2.5 pr-3 text-right font-medium">股數</th>
              <th className="py-2.5 pr-3 text-right font-medium">現價 (原幣)</th>
              <th className="py-2.5 pr-3 text-right font-medium">匯率</th>
              <th className="py-2.5 pr-3 text-right font-medium">折合台幣市值</th>
              <th className="py-2.5 pr-3 text-right font-medium">未實現損益</th>
              <th className="py-2.5 pr-3 text-right font-medium">報酬率</th>
              <th className="py-2.5 pr-3 text-right font-medium">佔比</th>
              <th className="py-2.5 text-right font-medium">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ml-surface-container">
            {items.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-6 text-center text-ml-on-surface-variant">
                  尚無證券持股資料
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.holding.id} className="transition-colors hover:bg-ml-surface-low">
                  <td className="py-3 pr-3 font-medium text-ml-on-surface">
                    <div>{item.holding.name}</div>
                    {item.holding.note && (
                      <div className="text-[11px] font-normal text-ml-on-surface-variant">
                        {item.holding.note}
                      </div>
                    )}
                  </td>
                  <td className="py-3 pr-3">
                    <span className="rounded bg-ml-surface-variant px-2 py-0.5 font-mono text-[11px] text-ml-on-surface-variant">
                      {item.holding.market} / {item.querySymbol}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-right font-mono tabular-nums">
                    {item.holding.shares.toLocaleString("zh-TW")}
                  </td>
                  <td className="py-3 pr-3 text-right font-mono tabular-nums">
                    <div>
                      {item.unitPrice.toLocaleString("zh-TW", {
                        maximumFractionDigits: 2
                      })}{" "}
                      {item.currency}
                    </div>
                    {item.usedFallbackPrice && (
                      <span className="inline-block rounded bg-ml-surface-high px-1.5 py-0.5 font-body text-[10px] font-medium text-ml-tertiary">
                        使用備援價／離線
                      </span>
                    )}
                  </td>
                  <td className="py-3 pr-3 text-right font-mono tabular-nums">
                    <div>{item.exchangeRate.toFixed(4)}</div>
                    {item.usedFallbackRate && (
                      <span className="inline-block rounded bg-ml-surface-high px-1.5 py-0.5 font-body text-[10px] font-medium text-ml-tertiary">
                        備援匯率
                      </span>
                    )}
                  </td>
                  <td className="py-3 pr-3 text-right font-mono font-semibold tabular-nums text-ml-on-surface">
                    {formatTwd(item.twdMarketValue)}
                  </td>
                  <td
                    className={`py-3 pr-3 text-right font-mono tabular-nums ${
                      item.unrealizedPnl === null
                        ? "text-ml-on-surface-variant"
                        : item.unrealizedPnl >= 0
                          ? "text-ml-positive"
                          : "text-ml-negative"
                    }`}
                  >
                    {item.unrealizedPnl === null
                      ? "—"
                      : formatTwd(item.unrealizedPnl)}
                  </td>
                  <td className="py-3 pr-3 text-right font-mono tabular-nums text-ml-on-surface">
                    {formatPercent(item.unrealizedReturnRate)}
                  </td>
                  <td className="py-3 pr-3 text-right font-mono tabular-nums text-ml-on-surface-variant">
                    {(item.portfolioShare * 100).toFixed(1)}%
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="mr-2 font-medium text-ml-primary hover:underline"
                    >
                      編輯
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item.holding.id)}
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
  );
}
