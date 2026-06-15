// CoinGecko を使った仮想通貨の価格取得ヘルパー（無料Demo APIまたはキーなし公開API）

// よく使うティッカー → CoinGecko ID のマッピング（小文字で判定）
const TICKER_TO_ID: Record<string, string> = {
  btc: "bitcoin",
  eth: "ethereum",
  sol: "solana",
  xrp: "ripple",
  ada: "cardano",
  doge: "dogecoin",
  bnb: "binancecoin",
  ltc: "litecoin",
  dot: "polkadot",
  avax: "avalanche-2",
  matic: "matic-network",
  link: "chainlink",
  trx: "tron",
  bch: "bitcoin-cash",
  shib: "shiba-inu",
};

/** asset.symbol を CoinGecko ID に正規化する（例: "BTC" -> "bitcoin", "bitcoin" -> "bitcoin"） */
export function toCoinGeckoId(symbol: string | null): string | null {
  if (!symbol) return null;
  const s = symbol.trim().toLowerCase();
  if (!s) return null;
  return TICKER_TO_ID[s] ?? s;
}

/**
 * 指定した CoinGecko ID 群の現在価格(JPY)を取得する。
 * 戻り値: { [coingeckoId]: jpyPrice }
 */
export async function fetchCryptoPricesJPY(ids: string[]): Promise<Record<string, number>> {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (unique.length === 0) return {};

  const params = new URLSearchParams({
    ids: unique.join(","),
    vs_currencies: "jpy",
  });

  const apiKey = process.env.COINGECKO_API_KEY;
  const base = apiKey
    ? "https://api.coingecko.com/api/v3/simple/price"
    : "https://api.coingecko.com/api/v3/simple/price";

  const headers: Record<string, string> = { accept: "application/json" };
  if (apiKey) headers["x-cg-demo-api-key"] = apiKey;

  const res = await fetch(`${base}?${params.toString()}`, {
    headers,
    // 価格はキャッシュさせず常に最新を取得
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`CoinGecko API error: ${res.status}`);
  }

  const data = (await res.json()) as Record<string, { jpy?: number }>;
  const out: Record<string, number> = {};
  for (const [id, v] of Object.entries(data)) {
    if (typeof v.jpy === "number") out[id] = v.jpy;
  }
  return out;
}
