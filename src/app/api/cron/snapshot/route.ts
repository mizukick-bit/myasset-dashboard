import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { toDateStr } from "@/lib/contributions";
import { Asset, assetValue, assetCost } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * 日次スナップショット作成バッチ。
 * 全ユーザーの当日総資産を集計し snapshots に保存（資産推移グラフ用）。
 */
export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  const todayStr = toDateStr(new Date());

  const { data: assets, error } = await supabase.from("assets").select("*");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // user_id ごとに集計
  const byUser = new Map<
    string,
    { total: number; cost: number; cat: Record<string, number> }
  >();

  for (const a of (assets ?? []) as Asset[]) {
    const u = byUser.get(a.user_id) ?? { total: 0, cost: 0, cat: {} };
    const v = assetValue(a);
    u.total += v;
    if (a.category !== "cash") u.cost += assetCost(a);
    u.cat[a.category] = (u.cat[a.category] ?? 0) + v;
    byUser.set(a.user_id, u);
  }

  let saved = 0;
  for (const [user_id, u] of byUser) {
    const { error: upErr } = await supabase.from("snapshots").upsert(
      {
        user_id,
        date: todayStr,
        total_value: u.total,
        total_cost: u.cost,
        by_category: u.cat,
      },
      { onConflict: "user_id,date" }
    );
    if (!upErr) saved++;
  }

  return NextResponse.json({ ok: true, date: todayStr, users: saved });
}
