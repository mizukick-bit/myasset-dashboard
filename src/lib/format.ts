export function yen(n: number): string {
  return "¥" + Math.round(n).toLocaleString("ja-JP");
}

export function signedYen(n: number): string {
  const s = n >= 0 ? "+" : "−";
  return s + "¥" + Math.abs(Math.round(n)).toLocaleString("ja-JP");
}

export function percent(n: number | null): string {
  if (n === null || !isFinite(n)) return "--";
  const s = n >= 0 ? "+" : "−";
  return s + Math.abs(n).toFixed(2) + "%";
}

/** 損益の符号に応じた Tailwind の文字色クラス（日本式：益=赤, 損=緑） */
export function gainColor(n: number): string {
  if (n > 0) return "text-gain";
  if (n < 0) return "text-loss";
  return "text-gray-500";
}
