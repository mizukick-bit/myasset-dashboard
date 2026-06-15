import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { calcAccumulation, computeNextRunDate, toDateStr } from "@/lib/contributions";
import type { ContributionPlan, Asset } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * 積立自動加算バッチ。
 * - 認可：Authorization: Bearer <CRON_SECRET>（Vercel Cron が自動付与）
 * - 稼働中かつ next_run_date <= 今日 の設定を実行
 * - 同日二重加算は contribution_logs の unique 制約で防止（べき等）
 */
export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  const today = new Date();
  const todayStr = toDateStr(today);

  const { data: plans, error } = await supabase
    .from("contribution_plans")
    .select("*")
    .eq("status", "active")
    .lte("next_run_date", todayStr);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  let executed = 0;
  const results: Array<Record<string, unknown>> = [];

  for (const plan of (plans ?? []) as ContributionPlan[]) {
    // 対象資産を取得
    const { data: asset } = await supabase
      .from("assets")
      .select("*")
      .eq("id", plan.asset_id)
      .single();
    if (!asset) continue;
    const a = asset as Asset;

    const acc = calcAccumulation(plan, {
      quantity: a.quantity,
      avg_cost: a.avg_cost,
      current_price: a.current_price,
      category: a.category,
    });

    // ログ挿入（unique(plan_id, executed_date) で二重実行を防止）
    const { error: logErr } = await supabase.from("contribution_logs").insert({
      user_id: plan.user_id,
      plan_id: plan.id,
      asset_id: plan.asset_id,
      executed_date: todayStr,
      added_amount: acc.addedAmount,
      added_quantity: acc.addedQuantity,
      unit_price: a.category === "cash" ? 1 : a.current_price,
    });
    if (logErr) {
      // 23505 = unique_violation（当日実行済み）→ スキップ
      results.push({ plan: plan.id, skipped: logErr.code });
      continue;
    }

    // 資産更新
    await supabase
      .from("assets")
      .update({
        quantity: a.category === "cash" ? a.quantity : acc.newQuantity,
        avg_cost: acc.newAvgCost,
        updated_at: new Date().toISOString(),
      })
      .eq("id", a.id);

    // 次回実行日を更新（期限切れなら停止）
    const next = computeNextRunDate(plan, today);
    const update: Partial<ContributionPlan> = { next_run_date: next };
    if (plan.end_date && next > plan.end_date) update.status = "paused";
    await supabase.from("contribution_plans").update(update).eq("id", plan.id);

    executed++;
    results.push({ plan: plan.id, addedAmount: acc.addedAmount, next });
  }

  return NextResponse.json({ ok: true, date: todayStr, executed, results });
}
