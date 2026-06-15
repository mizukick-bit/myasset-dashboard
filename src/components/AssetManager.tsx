"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  Asset,
  Account,
  Category,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  assetValue,
} from "@/lib/types";
import { yen } from "@/lib/format";

const EMPTY = {
  category: "jp_stock" as Category,
  name: "",
  symbol: "",
  quantity: "",
  avg_cost: "",
  current_price: "",
  currency: "JPY",
  account_id: "",
};

export default function AssetManager({
  initialAssets,
  accounts,
}: {
  initialAssets: Asset[];
  accounts: Account[];
}) {
  const supabase = createClient();
  const router = useRouter();
  const [assets, setAssets] = useState<Asset[]>(initialAssets);
  const [form, setForm] = useState({ ...EMPTY });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isCash = form.category === "cash";

  function reset() {
    setForm({ ...EMPTY });
    setEditingId(null);
    setError(null);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("セッションが切れました。再ログインしてください。");
      setSaving(false);
      return;
    }

    const payload = {
      user_id: user.id,
      category: form.category,
      name: form.name,
      symbol: form.symbol || null,
      quantity: Number(form.quantity || 0),
      avg_cost: Number(form.avg_cost || 0),
      current_price: isCash ? 1 : Number(form.current_price || 0),
      currency: form.currency,
      account_id: form.account_id || null,
      price_source: "manual",
      updated_at: new Date().toISOString(),
    };

    if (editingId) {
      const { data, error } = await supabase
        .from("assets")
        .update(payload)
        .eq("id", editingId)
        .select()
        .single();
      if (error) setError(error.message);
      else {
        setAssets((prev) => prev.map((a) => (a.id === editingId ? (data as Asset) : a)));
        reset();
      }
    } else {
      const { data, error } = await supabase.from("assets").insert(payload).select().single();
      if (error) setError(error.message);
      else {
        setAssets((prev) => [...prev, data as Asset]);
        reset();
      }
    }
    setSaving(false);
    router.refresh();
  }

  function edit(a: Asset) {
    setEditingId(a.id);
    setForm({
      category: a.category,
      name: a.name,
      symbol: a.symbol ?? "",
      quantity: String(a.quantity),
      avg_cost: String(a.avg_cost),
      current_price: String(a.current_price),
      currency: a.currency,
      account_id: a.account_id ?? "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function remove(id: string) {
    if (!confirm("この資産を削除しますか？")) return;
    const { error } = await supabase.from("assets").delete().eq("id", id);
    if (error) setError(error.message);
    else {
      setAssets((prev) => prev.filter((a) => a.id !== id));
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">資産管理</h1>

      {/* 入力フォーム */}
      <form onSubmit={save} className="bg-white rounded-xl shadow p-5 space-y-4">
        <div className="font-medium">{editingId ? "資産を編集" : "資産を登録"}</div>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="カテゴリ">
            <select
              className="input"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as Category })}
            >
              {CATEGORY_ORDER.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="口座（任意）">
            <select
              className="input"
              value={form.account_id}
              onChange={(e) => setForm({ ...form, account_id: e.target.value })}
            >
              <option value="">未指定</option>
              {accounts.map((ac) => (
                <option key={ac.id} value={ac.id}>
                  {ac.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={isCash ? "名称（例：〇〇銀行 普通預金）" : "銘柄名"}>
            <input
              className="input"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Field>
          {!isCash && (
            <Field label="銘柄コード / ティッカー（任意）">
              <input
                className="input"
                value={form.symbol}
                onChange={(e) => setForm({ ...form, symbol: e.target.value })}
                placeholder="例：7203 / AAPL / bitcoin"
              />
            </Field>
          )}
          {isCash ? (
            <Field label="残高（円）">
              <input
                className="input"
                type="number"
                step="any"
                required
                value={form.avg_cost}
                onChange={(e) => setForm({ ...form, avg_cost: e.target.value })}
              />
            </Field>
          ) : (
            <>
              <Field label="保有数量">
                <input
                  className="input"
                  type="number"
                  step="any"
                  required
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                />
              </Field>
              <Field label="平均取得単価">
                <input
                  className="input"
                  type="number"
                  step="any"
                  required
                  value={form.avg_cost}
                  onChange={(e) => setForm({ ...form, avg_cost: e.target.value })}
                />
              </Field>
              <Field label="現在価格">
                <input
                  className="input"
                  type="number"
                  step="any"
                  required
                  value={form.current_price}
                  onChange={(e) => setForm({ ...form, current_price: e.target.value })}
                />
              </Field>
              <Field label="通貨">
                <select
                  className="input"
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value })}
                >
                  <option value="JPY">JPY</option>
                  <option value="USD">USD</option>
                </select>
              </Field>
            </>
          )}
        </div>

        {error && <p className="text-sm text-gain">{error}</p>}

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={saving}
            className="bg-accent text-white rounded-lg px-5 py-2 text-sm font-medium disabled:opacity-50"
          >
            {saving ? "保存中..." : editingId ? "更新する" : "登録する"}
          </button>
          {editingId && (
            <button type="button" onClick={reset} className="text-sm text-gray-500 px-3">
              キャンセル
            </button>
          )}
        </div>
      </form>

      {/* 一覧 */}
      <div className="bg-white rounded-xl shadow overflow-x-auto">
        <table className="w-full text-sm min-w-[600px]">
          <thead className="bg-gray-100 text-gray-600">
            <tr>
              <th className="text-left px-4 py-2">カテゴリ</th>
              <th className="text-left px-4 py-2">銘柄</th>
              <th className="text-right px-4 py-2">数量</th>
              <th className="text-right px-4 py-2">評価額</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {assets.map((a) => (
              <tr key={a.id} className="border-t">
                <td className="px-4 py-3">{CATEGORY_LABELS[a.category]}</td>
                <td className="px-4 py-3">
                  {a.name}
                  {a.symbol && <span className="text-gray-400 ml-1">({a.symbol})</span>}
                </td>
                <td className="px-4 py-3 text-right">
                  {a.category === "cash" ? "--" : a.quantity}
                </td>
                <td className="px-4 py-3 text-right">{yen(assetValue(a))}</td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <button onClick={() => edit(a)} className="text-accent mr-3">
                    編集
                  </button>
                  <button onClick={() => remove(a.id)} className="text-gain">
                    削除
                  </button>
                </td>
              </tr>
            ))}
            {assets.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                  まだ資産がありません
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium mb-1">{label}</span>
      {children}
    </label>
  );
}
