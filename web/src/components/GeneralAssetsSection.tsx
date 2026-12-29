import { useState, type FormEvent } from "react";
import type {
  CreateGeneralAssetInput,
  CurrencyCode,
  GeneralAssetCategory,
  GeneralAssetValuation
} from "../../../shared/src/types.ts";
import { apiClient } from "../api/client.ts";
import { formatPercent, formatTwd } from "./KpiCards.tsx";

interface GeneralAssetsSectionProps {
  items: ReadonlyArray<GeneralAssetValuation>;
  onChanged: () => Promise<void>;
  onError: (message: string) => void;
}

interface GeneralAssetFormState {
  name: string;
  category: GeneralAssetCategory;
  currency: CurrencyCode;
  costOriginal: string;
  valueOriginal: string;
  updatedAt: string;
  note: string;
}

function createEmptyForm(): GeneralAssetFormState {
  return {
    name: "",
    category: "現金與存款",
    currency: "TWD",
    costOriginal: "",
    valueOriginal: "",
    updatedAt: new Date().toISOString().slice(0, 10),
    note: ""
  };
}

export function GeneralAssetsSection({
  items,
  onChanged,
  onError
}: GeneralAssetsSectionProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<GeneralAssetFormState>(createEmptyForm);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditingId(null);
    setForm(createEmptyForm());
    setFormOpen(true);
  };

  const openEdit = (item: GeneralAssetValuation) => {
    setEditingId(item.asset.id);
    setForm({
      name: item.asset.name,
      category: item.asset.category,
      currency: item.asset.currency,
      costOriginal:
        item.asset.costOriginal === null ? "" : String(item.asset.costOriginal),
      valueOriginal: String(item.asset.valueOriginal),
      updatedAt: item.asset.updatedAt,
      note: item.asset.note
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const valueOriginal = Number(form.valueOriginal);
    const costOriginal =
      form.costOriginal.trim() === "" ? null : Number(form.costOriginal);

    if (!form.name.trim()) {
      onError("資產名稱不可為空");
      return;
    }
    if (!Number.isFinite(valueOriginal) || valueOriginal < 0) {
      onError("目前價值必須為大於或等於 0 的數字");
      return;
    }
    if (
      costOriginal !== null &&
      (!Number.isFinite(costOriginal) || costOriginal < 0)
    ) {
      onError("取得成本必須為大於或等於 0 的數字");
      return;
    }

    const payload: CreateGeneralAssetInput = {
      name: form.name.trim(),
      category: form.category,
      currency: form.currency,
      costOriginal,
      valueOriginal,
      updatedAt: form.updatedAt,
      note: form.note.trim()
    };

    setSaving(true);
    try {
      if (editingId === null) {
        await apiClient.createGeneralAsset(payload);
      } else {
        await apiClient.updateGeneralAsset(editingId, payload);
      }
      setFormOpen(false);
      await onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : "儲存一般資產失敗");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiClient.deleteGeneralAsset(id);
      await onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : "刪除一般資產失敗");
    }
  };

  return (
    <section className="rounded-xl border border-ml-outline-variant bg-ml-surface-lowest p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-lg font-semibold text-ml-on-surface">
            一般資產（不動產、動產、基金、現金與存款）
          </h2>
          <p className="text-xs text-ml-on-surface-variant">
            手動紀錄各類一般資產現值與成本，外幣資產依最新或備援匯率折算為新台幣。
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="rounded-lg bg-ml-primary px-3.5 py-2 text-xs font-medium text-ml-on-primary transition-colors hover:bg-ml-primary-container"
        >
          + 新增一般資產
        </button>
      </div>

      {formOpen && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-ml-outline-variant bg-ml-surface-low p-4 sm:grid-cols-3 lg:grid-cols-4"
        >
          <label className="text-xs font-medium text-ml-on-surface">
            資產名稱 *
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1 w-full rounded-md border border-ml-outline-variant bg-ml-surface-lowest px-2.5 py-1.5 text-sm focus:border-ml-primary focus:outline-none"
              placeholder="例如：自住公寓"
            />
          </label>
          <label className="text-xs font-medium text-ml-on-surface">
            資產類別 *
            <select
              value={form.category}
              onChange={(e) =>
                setForm({
                  ...form,
                  category: e.target.value as GeneralAssetCategory
                })
              }
              className="mt-1 w-full rounded-md border border-ml-outline-variant bg-ml-surface-lowest px-2.5 py-1.5 text-sm focus:border-ml-primary focus:outline-none"
            >
              <option value="不動產">不動產</option>
              <option value="動產">動產</option>
              <option value="基金">基金</option>
              <option value="現金與存款">現金與存款</option>
            </select>
          </label>
          <label className="text-xs font-medium text-ml-on-surface">
            計價幣別 *
            <select
              value={form.currency}
              onChange={(e) =>
                setForm({ ...form, currency: e.target.value as CurrencyCode })
              }
              className="mt-1 w-full rounded-md border border-ml-outline-variant bg-ml-surface-lowest px-2.5 py-1.5 text-sm focus:border-ml-primary focus:outline-none"
            >
              <option value="TWD">TWD</option>
              <option value="USD">USD</option>
              <option value="HKD">HKD</option>
              <option value="JPY">JPY</option>
            </select>
          </label>
          <label className="text-xs font-medium text-ml-on-surface">
            目前價值（原幣）*
            <input
              type="number"
              step="any"
              min="0"
              required
              value={form.valueOriginal}
              onChange={(e) =>
                setForm({ ...form, valueOriginal: e.target.value })
              }
              className="mt-1 w-full rounded-md border border-ml-outline-variant bg-ml-surface-lowest px-2.5 py-1.5 text-sm focus:border-ml-primary focus:outline-none"
            />
          </label>
          <label className="text-xs font-medium text-ml-on-surface">
            取得成本（原幣）
            <input
              type="number"
              step="any"
              min="0"
              value={form.costOriginal}
              onChange={(e) =>
                setForm({ ...form, costOriginal: e.target.value })
              }
              className="mt-1 w-full rounded-md border border-ml-outline-variant bg-ml-surface-lowest px-2.5 py-1.5 text-sm focus:border-ml-primary focus:outline-none"
            />
          </label>
          <label className="text-xs font-medium text-ml-on-surface">
            更新日期 *
            <input
              type="date"
              required
              value={form.updatedAt}
              onChange={(e) => setForm({ ...form, updatedAt: e.target.value })}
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
        <table className="w-full min-w-[780px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-ml-outline-variant text-ml-on-surface-variant">
              <th className="py-2.5 pr-3 font-medium">資產名稱</th>
              <th className="py-2.5 pr-3 font-medium">類別</th>
              <th className="py-2.5 pr-3 text-right font-medium">原幣價值</th>
              <th className="py-2.5 pr-3 text-right font-medium">匯率</th>
              <th className="py-2.5 pr-3 text-right font-medium">折合台幣市值</th>
              <th className="py-2.5 pr-3 text-right font-medium">未實現損益</th>
              <th className="py-2.5 pr-3 text-right font-medium">報酬率</th>
              <th className="py-2.5 pr-3 text-right font-medium">佔比</th>
              <th className="py-2.5 pr-3 font-medium">更新日期</th>
              <th className="py-2.5 text-right font-medium">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ml-surface-container">
            {items.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-6 text-center text-ml-on-surface-variant">
                  尚無一般資產資料
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.asset.id} className="transition-colors hover:bg-ml-surface-low">
                  <td className="py-3 pr-3 font-medium text-ml-on-surface">
                    <div>{item.asset.name}</div>
                    {item.asset.note && (
                      <div className="text-[11px] font-normal text-ml-on-surface-variant">
                        {item.asset.note}
                      </div>
                    )}
                  </td>
                  <td className="py-3 pr-3">
                    <span className="rounded bg-ml-secondary-container px-2 py-0.5 text-[11px] text-ml-on-secondary-container">
                      {item.asset.category}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-right font-mono tabular-nums">
                    {item.asset.valueOriginal.toLocaleString("zh-TW")}{" "}
                    {item.asset.currency}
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
                  <td className="py-3 pr-3 font-mono text-ml-on-surface-variant">
                    {item.asset.updatedAt}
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
                      onClick={() => void handleDelete(item.asset.id)}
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
