import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchCryptoPricesJPY, toCoinGeckoId } from "@/lib/prices";
import type { Asset } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * 全ユーザーの仮想通貨資産の価格を日次で自動更新するバッチ。
 * Vercel Cron が CRON_SECRET 付きで呼び出す。
 */
export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  const { data: assets, error } = await supabase
    .from("assets")
    .select("*")
    .eq("category", "crypto");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const cryptos = (assets ?? []) as Asset[];
  if (cryptos.length === 0) return NextResponse.json({ ok: true, updated: 0 });

  const idByAsset = new Map<string, string>();
  for (const a of cryptos) {
    const id = toCoinGeckoId(a.symbol);
    if (id) idByAsset.set(a.id, id);
  }

  let prices: Record<string, number> = {};
  try {
    prices = await fetchCryptoPricesJPY([...idByAsset.values()]);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "price fetch failed" },
      { status: 502 }
    );
  }

  let updated = 0;
  for (const a of cryptos) {
    const id = idByAsset.get(a.id);
    const price = id ? prices[id] : undefined;
    if (typeof price !== "number") continue;
    const { error: upErr } = await supabase
      .from("assets")
      .update({
        current_price: price,
        currency: "JPY",
        price_source: "coingecko",
        updated_at: new Date().toISOString(),
      })
      .eq("id", a.id);
    if (!upErr) updated++;
  }

  return NextResponse.json({ ok: true, updated });
}
