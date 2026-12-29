import { useState, type FormEvent } from "react";
import type { LiabilityItem } from "../../../shared/src/types.ts";
import { apiClient } from "../api/client.ts";
import { formatTwd } from "./KpiCards.tsx";

interface LiabilitiesSectionProps {
  items: ReadonlyArray<LiabilityItem>;
  onChanged: () => Promise<void>;
  onError: (message: string) => void;
}

export function LiabilitiesSection({
  items,
  onChanged,
  onError
}: LiabilitiesSectionProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [amountTwd, setAmountTwd] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditingId(null);
    setName("");
    setAmountTwd("");
    setNote("");
    setFormOpen(true);
  };

  const openEdit = (item: LiabilityItem) => {
    setEditingId(item.id);
    setName(item.name);
    setAmountTwd(String(item.amountTwd));
    setNote(item.note);
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const amount = Number(amountTwd);
    if (!name.trim()) {
      onError("負債名稱不可為空");
      return;
    }
    if (!Number.isFinite(amount) || amount < 0) {
      onError("負債金額必須為大於或等於 0 的數字");
      return;
    }

    setSaving(true);
    try {
      const payload = { name: name.trim(), amountTwd: amount, note: note.trim() };
      if (editingId === null) {
        await apiClient.createLiability(payload);
      } else {
        await apiClient.updateLiability(editingId, payload);
      }
      setFormOpen(false);
      await onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : "儲存負債失敗");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiClient.deleteLiability(id);
      await onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : "刪除負債失敗");
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            負債明細（選用）
          </h2>
          <p className="text-xs text-slate-500">
            記錄房貸、車貸等負債項目，系統將自動計算個人淨資產（總資產 − 總負債）。
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
        >
          + 新增負債
        </button>
      </div>

      {formOpen && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3"
        >
          <label className="text-xs font-medium text-slate-700">
            負債名稱 *
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
              placeholder="例如：房屋貸款"
            />
          </label>
          <label className="text-xs font-medium text-slate-700">
            負債金額 (TWD) *
            <input
              type="number"
              step="any"
              min="0"
              required
              value={amountTwd}
              onChange={(e) => setAmountTwd(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
            />
          </label>
          <label className="text-xs font-medium text-slate-700">
            備註
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
            />
          </label>
          <div className="flex items-end gap-2 sm:col-span-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? "儲存中..." : editingId === null ? "確認新增" : "儲存變更"}
            </button>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100"
            >
              取消
            </button>
          </div>
        </form>
      )}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2 pr-3 font-medium">負債名稱</th>
              <th className="py-2 pr-3 text-right font-medium">金額 (TWD)</th>
              <th className="py-2 pr-3 font-medium">備註</th>
              <th className="py-2 text-right font-medium">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-6 text-center text-slate-400">
                  目前無負債項目
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-3 font-medium text-slate-900">
                    {item.name}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-medium tabular-nums text-rose-600">
                    {formatTwd(item.amountTwd)}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-500">{item.note}</td>
                  <td className="py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="mr-2 text-indigo-600 hover:underline"
                    >
                      編輯
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item.id)}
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
  );
}
