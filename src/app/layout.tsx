import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MyAsset Dashboard",
  description: "保有資産を一元管理する個人向けダッシュボード",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
