"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function RefreshPricesButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function refresh() {
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/prices/refresh", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "更新に失敗しました");
      if (data.updated > 0) {
        setMsg(`${data.updated}件の価格を更新しました`);
        router.refresh();
      } else {
        setMsg(data.message || "更新対象の仮想通貨がありません");
      }
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "エラーが発生しました");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      <button
        onClick={refresh}
        disabled={loading}
        className="bg-accent text-white rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50"
      >
        {loading ? "更新中..." : "価格を更新（仮想通貨）"}
      </button>
      {msg && <span className="text-sm text-gray-500">{msg}</span>}
    </div>
  );
}
