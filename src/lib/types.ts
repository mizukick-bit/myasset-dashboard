export type Category =
  | "jp_stock"
  | "us_stock"
  | "fund"
  | "crypto"
  | "cash"
  | "bond";

export const CATEGORY_LABELS: Record<Category, string> = {
  jp_stock: "国内株式",
  us_stock: "米国株式",
  fund: "投資信託",
  crypto: "仮想通貨",
  cash: "現金・預金",
  bond: "債券",
};

export const CATEGORY_COLORS: Record<Category, string> = {
  jp_stock: "#2f6fed",
  us_stock: "#e0529c",
  fund: "#8cc63f",
  crypto: "#f5a623",
  cash: "#f6c343",
  bond: "#d83b51",
};

export const CATEGORY_ORDER: Category[] = [
  "jp_stock",
  "us_stock",
  "fund",
  "crypto",
  "bond",
  "cash",
];

export interface Asset {
  id: string;
  user_id: string;
  account_id: string | null;
  category: Category;
  symbol: string | null;
  name: string;
  quantity: number;
  avg_cost: number;
  current_price: number;
  currency: string;
  price_source: string;
  updated_at: string;
  created_at: string;
}

export interface Account {
  id: string;
  user_id: string;
  name: string;
  type: string;
  created_at: string;
}

export interface ContributionPlan {
  id: string;
  user_id: string;
  asset_id: string;
  mode: "amount" | "quantity";
  amount: number;
  frequency: "daily" | "weekly" | "monthly" | "bimonthly";
  day_of_month: number | null;
  day_of_week: number | null;
  start_date: string;
  end_date: string | null;
  next_run_date: string;
  status: "active" | "paused";
  created_at: string;
}

export interface CategorySummary {
  category: Category;
  value: number;
  cost: number;
  gain: number;
  gainRate: number | null;
}

/** 評価額 = 数量 × 現在価格（現金は avg_cost を残高とみなす） */
export function assetValue(a: Pick<Asset, "category" | "quantity" | "avg_cost" | "current_price">): number {
  if (a.category === "cash") return a.avg_cost * (a.quantity || 1);
  return a.quantity * a.current_price;
}

/** 取得原価 = 数量 × 平均取得単価（現金は残高そのもの） */
export function assetCost(a: Pick<Asset, "category" | "quantity" | "avg_cost">): number {
  if (a.category === "cash") return a.avg_cost * (a.quantity || 1);
  return a.quantity * a.avg_cost;
}
