import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { fetchCryptoPricesJPY, toCoinGeckoId } from "@/lib/prices";
import type { Asset } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * ログイン中ユーザーの仮想通貨資産の現在価格(JPY)を CoinGecko から取得して更新する。
 * 「価格を更新」ボタンから呼ばれる。RLS により本人の資産のみ更新される。
 */
export async function POST() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data: assets, error } = await supabase
    .from("assets")
    .select("*")
    .eq("category", "crypto");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const cryptos = (assets ?? []) as Asset[];
  if (cryptos.length === 0) {
    return NextResponse.json({ ok: true, updated: 0, message: "仮想通貨の資産がありません" });
  }

  // symbol -> coingecko id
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
  const notFound: string[] = [];
  for (const a of cryptos) {
    const id = idByAsset.get(a.id);
    const price = id ? prices[id] : undefined;
    if (typeof price !== "number") {
      if (a.symbol) notFound.push(a.symbol);
      continue;
    }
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

  return NextResponse.json({ ok: true, updated, notFound });
}
