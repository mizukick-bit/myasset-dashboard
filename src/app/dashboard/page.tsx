import { Fragment } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import NavBar from "@/components/NavBar";
import AllocationChart, { Slice } from "@/components/AllocationChart";
import RefreshPricesButton from "@/components/RefreshPricesButton";
import {
  Asset,
  Category,
  CATEGORY_LABELS,
  CATEGORY_COLORS,
  CATEGORY_ORDER,
  assetValue,
  assetCost,
} from "@/lib/types";
import { yen, signedYen, percent, gainColor } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: assets } = await supabase
    .from("assets")
    .select("*")
    .order("created_at", { ascending: true });

  const list = (assets ?? []) as Asset[];

  // カテゴリ別集計
  const byCat = new Map<Category, { value: number; cost: number }>();
  // カテゴリ別の銘柄一覧（ドリルダウン表示用）
  const assetsByCat = new Map<Category, Asset[]>();
  for (const a of list) {
    const v = assetValue(a);
    const c = assetCost(a);
    const cur = byCat.get(a.category) ?? { value: 0, cost: 0 };
    cur.value += v;
    cur.cost += c;
    byCat.set(a.category, cur);

    const arr = assetsByCat.get(a.category) ?? [];
    arr.push(a);
    assetsByCat.set(a.category, arr);
  }

  const totalValue = [...byCat.values()].reduce((s, x) => s + x.value, 0);
  // 評価損益は現金を除く投資資産のみ
  const invest = CATEGORY_ORDER.filter((c) => c !== "cash");
  const totalCost = invest.reduce((s, c) => s + (byCat.get(c)?.cost ?? 0), 0);
  const totalInvestValue = invest.reduce((s, c) => s + (byCat.get(c)?.value ?? 0), 0);
  const totalGain = totalInvestValue - totalCost;
  const totalGainRate = totalCost > 0 ? (totalGain / totalCost) * 100 : null;

  const slices: Slice[] = CATEGORY_ORDER.filter((c) => (byCat.get(c)?.value ?? 0) > 0).map(
    (c) => ({
      name: CATEGORY_LABELS[c],
      value: byCat.get(c)!.value,
      color: CATEGORY_COLORS[c],
    })
  );

  return (
    <>
      <NavBar email={user.email ?? undefined} />
      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="text-xl font-bold">資産残高</h1>
          <RefreshPricesButton />
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {/* サマリー */}
          <div className="bg-white rounded-xl shadow p-6">
            <div className="text-sm text-gray-500">総資産</div>
            <div className="text-3xl font-bold mt-1">{yen(totalValue)}</div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <div className="text-gray-500">評価損益</div>
                <div className={`text-lg font-semibold ${gainColor(totalGain)}`}>
                  {signedYen(totalGain)}
                </div>
              </div>
              <div>
                <div className="text-gray-500">評価損益率</div>
                <div className={`text-lg font-semibold ${gainColor(totalGain)}`}>
                  {percent(totalGainRate)}
                </div>
              </div>
            </div>
          </div>

          {/* 構成比率 */}
          <div className="bg-white rounded-xl shadow p-4">
            <div className="text-sm text-gray-500 mb-1 px-2">資産構成比率</div>
            <AllocationChart data={slices} />
          </div>
        </div>

        {/* カテゴリ別明細（銘柄までドリルダウン表示） */}
        <div className="bg-white rounded-xl shadow overflow-x-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead className="bg-accent text-white">
              <tr>
                <th className="text-left px-4 py-2 font-medium">商品・銘柄</th>
                <th className="text-right px-4 py-2 font-medium">数量</th>
                <th className="text-right px-4 py-2 font-medium">評価額</th>
                <th className="text-right px-4 py-2 font-medium">評価損益</th>
                <th className="text-right px-4 py-2 font-medium">損益率</th>
              </tr>
            </thead>
            <tbody>
              {CATEGORY_ORDER.filter((c) => byCat.has(c)).map((c) => {
                const row = byCat.get(c)!;
                const gain = c === "cash" ? 0 : row.value - row.cost;
                const rate = c === "cash" || row.cost === 0 ? null : (gain / row.cost) * 100;
                const items = assetsByCat.get(c) ?? [];
                return (
                  <Fragment key={c}>
                    {/* カテゴリ集計行 */}
                    <tr className="border-t bg-gray-50 font-semibold">
                      <td className="px-4 py-2.5">
                        <span
                          className="inline-block w-2 h-4 rounded-sm mr-2 align-middle"
                          style={{ background: CATEGORY_COLORS[c] }}
                        />
                        {CATEGORY_LABELS[c]}
                      </td>
                      <td className="px-4 py-2.5 text-right text-gray-400">{items.length}件</td>
                      <td className="px-4 py-2.5 text-right">{yen(row.value)}</td>
                      <td className={`px-4 py-2.5 text-right ${gainColor(gain)}`}>
                        {c === "cash" ? "--" : signedYen(gain)}
                      </td>
                      <td className={`px-4 py-2.5 text-right ${gainColor(gain)}`}>
                        {percent(rate)}
                      </td>
                    </tr>
                    {/* 銘柄明細行 */}
                    {items.map((a) => {
                      const v = assetValue(a);
                      const cost = assetCost(a);
                      const g = c === "cash" ? 0 : v - cost;
                      const r = c === "cash" || cost === 0 ? null : (g / cost) * 100;
                      return (
                        <tr key={a.id} className="border-t border-gray-100">
                          <td className="px-4 py-2 pl-10 text-gray-700">
                            {a.name}
                            {a.symbol && (
                              <span className="text-gray-400 ml-1">({a.symbol})</span>
                            )}
                          </td>
                          <td className="px-4 py-2 text-right text-gray-600">
                            {c === "cash" ? "--" : a.quantity}
                          </td>
                          <td className="px-4 py-2 text-right">{yen(v)}</td>
                          <td className={`px-4 py-2 text-right ${gainColor(g)}`}>
                            {c === "cash" ? "--" : signedYen(g)}
                          </td>
                          <td className={`px-4 py-2 text-right ${gainColor(g)}`}>
                            {percent(r)}
                          </td>
                        </tr>
                      );
                    })}
                  </Fragment>
                );
              })}
              {list.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                    まだ資産がありません。「資産管理」から登録してください。
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-gray-300 bg-gray-100 font-bold">
                <td className="px-4 py-3">合計</td>
                <td className="px-4 py-3"></td>
                <td className="px-4 py-3 text-right">{yen(totalValue)}</td>
                <td className={`px-4 py-3 text-right ${gainColor(totalGain)}`}>
                  {signedYen(totalGain)}
                </td>
                <td className={`px-4 py-3 text-right ${gainColor(totalGain)}`}>
                  {percent(totalGainRate)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </main>
    </>
  );
}
