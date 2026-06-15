"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Asset, ContributionPlan, CATEGORY_LABELS } from "@/lib/types";
import { yen } from "@/lib/format";

const FREQ_LABELS: Record<ContributionPlan["frequency"], string> = {
  daily: "毎日",
  weekly: "毎週",
  monthly: "毎月",
  bimonthly: "隔月",
};

export default function PlanManager({
  initialPlans,
  assets,
}: {
  initialPlans: ContributionPlan[];
  assets: Asset[];
}) {
  const supabase = createClient();
  const router = useRouter();
  const [plans, setPlans] = useState<ContributionPlan[]>(initialPlans);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    asset_id: assets[0]?.id ?? "",
    mode: "amount" as "amount" | "quantity",
    amount: "",
    frequency: "monthly" as ContributionPlan["frequency"],
    day_of_month: "1",
  });

  const assetName = (id: string) => {
    const a = assets.find((x) => x.id === id);
    return a ? `${CATEGORY_LABELS[a.category]} / ${a.name}` : "(削除済み)";
  };

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return setError("再ログインしてください。");
    if (!form.asset_id) return setError("対象資産を選択してください（先に資産を登録）。");

    const today = new Date().toISOString().slice(0, 10);
    const payload = {
      user_id: user.id,
      asset_id: form.asset_id,
      mode: form.mode,
      amount: Number(form.amount || 0),
      frequency: form.frequency,
      day_of_month: Number(form.day_of_month || 1),
      start_date: today,
      next_run_date: today,
      status: "active",
    };
    const { data, error } = await supabase
      .from("contribution_plans")
      .insert(payload)
      .select()
      .single();
    if (error) setError(error.message);
    else {
      setPlans((p) => [...p, data as ContributionPlan]);
      setForm({ ...form, amount: "" });
      router.refresh();
    }
  }

  async function toggle(plan: ContributionPlan) {
    const next = plan.status === "active" ? "paused" : "active";
    const { error } = await supabase
      .from("contribution_plans")
      .update({ status: next })
      .eq("id", plan.id);
    if (!error) {
      setPlans((p) => p.map((x) => (x.id === plan.id ? { ...x, status: next } : x)));
      router.refresh();
    }
  }

  async function remove(id: string) {
    if (!confirm("この積立設定を削除しますか？")) return;
    const { error } = await supabase.from("contribution_plans").delete().eq("id", id);
    if (!error) {
      setPlans((p) => p.filter((x) => x.id !== id));
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">積立設定</h1>

      <form onSubmit={add} className="bg-white rounded-xl shadow p-5 space-y-4">
        <div className="font-medium">積立を追加</div>
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="block text-sm font-medium mb-1">対象資産</span>
            <select
              className="w-full border rounded-lg px-3 py-2"
              value={form.asset_id}
              onChange={(e) => setForm({ ...form, asset_id: e.target.value })}
            >
              {assets.length === 0 && <option value="">資産がありません</option>}
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {CATEGORY_LABELS[a.category]} / {a.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="block text-sm font-medium mb-1">方式</span>
            <select
              className="w-full border rounded-lg px-3 py-2"
              value={form.mode}
              onChange={(e) => setForm({ ...form, mode: e.target.value as "amount" | "quantity" })}
            >
              <option value="amount">金額指定</option>
              <option value="quantity">数量指定</option>
            </select>
          </label>
          <label className="block">
            <span className="block text-sm font-medium mb-1">
              1回あたり（{form.mode === "amount" ? "金額" : "数量"}）
            </span>
            <input
              className="w-full border rounded-lg px-3 py-2"
              type="number"
              step="any"
              required
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
          </label>
          <label className="block">
            <span className="block text-sm font-medium mb-1">頻度</span>
            <select
              className="w-full border rounded-lg px-3 py-2"
              value={form.frequency}
              onChange={(e) =>
                setForm({ ...form, frequency: e.target.value as ContributionPlan["frequency"] })
              }
            >
              <option value="daily">毎日</option>
              <option value="weekly">毎週</option>
              <option value="monthly">毎月</option>
              <option value="bimonthly">隔月</option>
            </select>
          </label>
          {(form.frequency === "monthly" || form.frequency === "bimonthly") && (
            <label className="block">
              <span className="block text-sm font-medium mb-1">実行日（毎月X日）</span>
              <input
                className="w-full border rounded-lg px-3 py-2"
                type="number"
                min={1}
                max={28}
                value={form.day_of_month}
                onChange={(e) => setForm({ ...form, day_of_month: e.target.value })}
              />
            </label>
          )}
        </div>
        {error && <p className="text-sm text-gain">{error}</p>}
        <button className="bg-accent text-white rounded-lg px-5 py-2 text-sm font-medium">
          追加する
        </button>
      </form>

      <div className="bg-white rounded-xl shadow overflow-x-auto">
        <table className="w-full text-sm min-w-[640px]">
          <thead className="bg-gray-100 text-gray-600">
            <tr>
              <th className="text-left px-4 py-2">対象資産</th>
              <th className="text-left px-4 py-2">内容</th>
              <th className="text-left px-4 py-2">次回実行日</th>
              <th className="text-center px-4 py-2">状態</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {plans.map((p) => (
              <tr key={p.id} className="border-t">
                <td className="px-4 py-3">{assetName(p.asset_id)}</td>
                <td className="px-4 py-3">
                  {FREQ_LABELS[p.frequency]}・
                  {p.mode === "amount" ? yen(p.amount) : `${p.amount}口/枚`}
                </td>
                <td className="px-4 py-3">{p.next_run_date}</td>
                <td className="px-4 py-3 text-center">
                  <button
                    onClick={() => toggle(p)}
                    className={
                      p.status === "active"
                        ? "text-loss font-medium"
                        : "text-gray-400 font-medium"
                    }
                  >
                    {p.status === "active" ? "稼働中" : "停止中"}
                  </button>
                </td>
                <td className="px-4 py-3 text-right">
                  <button onClick={() => remove(p.id)} className="text-gain">
                    削除
                  </button>
                </td>
              </tr>
            ))}
            {plans.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                  積立設定がありません
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-gray-400">
        ※ 積立は毎日の自動バッチ（/api/cron/contributions）で、次回実行日が当日以前の稼働中設定について実行されます。
      </p>
    </div>
  );
}
