import type { ContributionPlan } from "./types";

/** frequency に応じて次回実行日を計算する */
export function computeNextRunDate(plan: ContributionPlan, from: Date): string {
  const d = new Date(from.getTime());
  switch (plan.frequency) {
    case "daily":
      d.setDate(d.getDate() + 1);
      break;
    case "weekly":
      d.setDate(d.getDate() + 7);
      break;
    case "bimonthly":
      d.setMonth(d.getMonth() + 2);
      if (plan.day_of_month) d.setDate(plan.day_of_month);
      break;
    case "monthly":
    default:
      d.setMonth(d.getMonth() + 1);
      if (plan.day_of_month) d.setDate(plan.day_of_month);
      break;
  }
  return toDateStr(d);
}

export function toDateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export interface Accumulation {
  addedQuantity: number;
  addedAmount: number;
  newQuantity: number;
  newAvgCost: number;
}

/**
 * 積立1回分の加算結果を算出する。
 * - mode=amount: 金額指定 → 数量 = 金額 / 単価
 * - mode=quantity: 数量指定 → 金額 = 数量 * 単価
 * - 現金カテゴリ(unitPrice<=0)は残高(avg_cost)に金額を加算する扱い
 */
export function calcAccumulation(
  plan: ContributionPlan,
  current: { quantity: number; avg_cost: number; current_price: number; category: string }
): Accumulation {
  const unitPrice = current.current_price;

  // 現金は残高加算
  if (current.category === "cash") {
    const addedAmount = plan.amount;
    return {
      addedQuantity: 0,
      addedAmount,
      newQuantity: current.quantity || 1,
      newAvgCost: current.avg_cost + addedAmount,
    };
  }

  let addedQuantity: number;
  let addedAmount: number;
  if (plan.mode === "amount") {
    addedAmount = plan.amount;
    addedQuantity = unitPrice > 0 ? plan.amount / unitPrice : 0;
  } else {
    addedQuantity = plan.amount;
    addedAmount = plan.amount * unitPrice;
  }

  const newQuantity = current.quantity + addedQuantity;
  const newCostTotal = current.quantity * current.avg_cost + addedAmount;
  const newAvgCost = newQuantity > 0 ? newCostTotal / newQuantity : current.avg_cost;

  return { addedQuantity, addedAmount, newQuantity, newAvgCost };
}
