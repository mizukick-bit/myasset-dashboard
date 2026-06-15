# MyAsset Dashboard

保有資産（国内株式・米国株式・投資信託・仮想通貨・現金・債券）を一元管理する個人向け資産ダッシュボードです。SBI証券「My資産」を参考に、総資産・評価損益・構成比率を一画面で確認でき、積立設定に基づく自動加算（日次バッチ）に対応します。

技術スタック: **Next.js 14 (App Router) / TypeScript / Tailwind CSS / Recharts / Supabase (PostgreSQL + Auth)**

---

## 機能（このリポジトリに含まれるもの）

- メール＋パスワードによる会員登録・ログイン（Supabase Auth）
- 資産の登録 / 編集 / 削除（カテゴリ・口座・数量・取得単価・現在価格）
- ダッシュボード（総資産・評価損益・評価損益率・構成比率の円グラフ・カテゴリ別明細）
- 積立設定（金額/数量・頻度・実行日）と自動加算バッチ `/api/cron/contributions`
- 日次スナップショット `/api/cron/snapshot`（資産推移グラフ用データ蓄積）
- 行レベルセキュリティ(RLS)による本人データの分離

---

## セットアップ手順

### 1. 依存関係のインストール

```bash
npm install
```

### 2. Supabase プロジェクトを用意

1. <https://supabase.com> で無料プロジェクトを作成。
2. ダッシュボードの **SQL Editor** を開き、`supabase/schema.sql` の中身を貼り付けて実行（テーブル・RLS・トリガを作成）。
3. **Project Settings → API** から以下を控える:
   - `Project URL`
   - `anon public` キー
   - `service_role` キー（サーバー専用・厳重に管理）

### 3. 環境変数

`.env.example` をコピーして `.env.local` を作成し、値を埋める:

```bash
cp .env.example .env.local
```

```
NEXT_PUBLIC_SUPABASE_URL=...        # Project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=...   # anon public
SUPABASE_SERVICE_ROLE_KEY=...       # service_role（公開禁止）
CRON_SECRET=（長いランダム文字列）
```

### 4. 開発サーバー起動

```bash
npm run dev
```

<http://localhost:3000> を開く → `/login` で会員登録 → ダッシュボードへ。

> メール確認を省略したい場合は、Supabase の **Authentication → Providers → Email** で「Confirm email」をオフにすると、登録後すぐログインできます（開発時のみ推奨）。

---

## 積立バッチの動作確認（ローカル）

`CRON_SECRET` を付けて呼び出します:

```bash
curl -H "Authorization: Bearer <CRON_SECRET>" http://localhost:3000/api/cron/contributions
curl -H "Authorization: Bearer <CRON_SECRET>" http://localhost:3000/api/cron/snapshot
```

稼働中かつ `next_run_date <= 今日` の積立設定について、数量・平均取得単価・元本を更新し、`contribution_logs` に記録します。同日二重実行は unique 制約で防止されます（べき等）。

---

## デプロイ（Vercel・無料 Hobby）

1. GitHub にこのリポジトリを push。
2. <https://vercel.com> で Import。
3. **Environment Variables** に `.env.local` と同じ4項目を登録。
4. デプロイ。`vercel.json` の `crons` 設定により、毎日 `/api/cron/*` が自動実行されます（Hobby プランは1日1回まで）。

> Supabase 無料プロジェクトは7日間アクセスがないと一時停止します。日次 cron が毎日 DB に触れるため、これが停止回避になります。

---

## 仮想通貨の価格自動取得（CoinGecko）

- 仮想通貨カテゴリの資産は、`symbol` に CoinGecko ID（例: `bitcoin`, `ethereum`, `solana`）または主要ティッカー（`BTC`, `ETH` 等）を入れておくと、現在価格(JPY)を自動取得できます。
- ダッシュボードの「価格を更新（仮想通貨）」ボタンで即時更新（`POST /api/prices/refresh`）。
- 毎日自動更新（`GET /api/cron/prices`、Vercel Cron）。
- APIキーは任意。`COINGECKO_API_KEY`（Demoキー）を設定するとレート制限が安定します。未設定でも動作します。
- 株式・投資信託は引き続き手動更新です（別途の株価APIが必要）。

## 今後の拡張（設計書の Phase 4 以降）

- 国内株(J-Quants)・米国株・為替の価格自動取得
- 資産推移グラフの描画（`snapshots` を折れ線表示）
- 実現損益（`transactions` 集計）、CSV入出力、2要素認証(TOTP)

---

## ディレクトリ構成

```
src/
  app/
    login/                ログイン・新規登録
    dashboard/            資産残高ダッシュボード
    assets/               資産管理(CRUD)
    plans/                積立設定
    auth/confirm/         メール確認コールバック
    auth/signout/         ログアウト
    api/cron/contributions/   積立自動加算バッチ
    api/cron/snapshot/        日次スナップショット
  components/             NavBar / AllocationChart / AssetManager / PlanManager
  lib/
    supabase/             client(ブラウザ) / server(SSR) / admin(service_role)
    types.ts              型・カテゴリ定義・評価額計算
    format.ts             金額・損益の整形
    contributions.ts      積立加算ロジック・次回実行日計算
  middleware.ts           未ログイン時のリダイレクト・セッション更新
supabase/schema.sql       DBスキーマ・RLS
vercel.json               cron スケジュール
```
