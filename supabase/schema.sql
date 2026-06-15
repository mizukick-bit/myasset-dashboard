-- =====================================================================
-- MyAsset Dashboard - Supabase schema
-- Supabase ダッシュボード > SQL Editor に貼り付けて実行してください。
-- 認証は Supabase Auth (auth.users) を利用します。本スキーマの user_id は
-- auth.users.id を参照し、全テーブルに行レベルセキュリティ(RLS)を適用します。
-- =====================================================================

-- 拡張（UUID生成）
create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- profiles : 認証ユーザーの追加プロフィール（基軸通貨など）
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  base_currency text not null default 'JPY',
  created_at   timestamptz not null default now()
);

-- 新規ユーザー作成時に profiles を自動作成
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, split_part(new.email, '@', 1))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- accounts : 口座（証券・銀行・取引所・ウォレット）
-- ---------------------------------------------------------------------
create table if not exists public.accounts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  name       text not null,
  type       text not null default 'brokerage', -- brokerage / bank / exchange / wallet
  created_at timestamptz not null default now()
);
create index if not exists idx_accounts_user on public.accounts(user_id);

-- ---------------------------------------------------------------------
-- assets : 保有資産（1行=1保有対象）
-- ---------------------------------------------------------------------
create table if not exists public.assets (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  account_id    uuid references public.accounts(id) on delete set null,
  category      text not null,            -- jp_stock / us_stock / fund / crypto / cash / bond ...
  symbol        text,                     -- ティッカー/コード（現金は null 可）
  name          text not null,
  quantity      numeric not null default 0,
  avg_cost      numeric not null default 0, -- 平均取得単価（現金は残高）
  current_price numeric not null default 0, -- 現在価格（キャッシュ）
  currency      text not null default 'JPY',
  price_source  text not null default 'manual', -- manual / coingecko / jquants ...
  updated_at    timestamptz not null default now(),
  created_at    timestamptz not null default now()
);
create index if not exists idx_assets_user on public.assets(user_id);

-- ---------------------------------------------------------------------
-- contribution_plans : 積立設定
-- ---------------------------------------------------------------------
create table if not exists public.contribution_plans (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  asset_id     uuid not null references public.assets(id) on delete cascade,
  mode         text not null default 'amount',  -- amount(金額指定) / quantity(数量指定)
  amount       numeric not null,                -- 1回あたりの金額または数量
  frequency    text not null default 'monthly', -- daily / weekly / monthly / bimonthly
  day_of_month int default 1,                   -- 月次の実行日
  day_of_week  int default 1,                   -- 週次の実行曜日(0=日曜)
  start_date   date not null default current_date,
  end_date     date,                            -- null = 無期限
  next_run_date date not null default current_date,
  status       text not null default 'active',  -- active / paused
  created_at   timestamptz not null default now()
);
create index if not exists idx_plans_user on public.contribution_plans(user_id);
create index if not exists idx_plans_next on public.contribution_plans(next_run_date) where status = 'active';

-- ---------------------------------------------------------------------
-- contribution_logs : 積立実行ログ
-- ---------------------------------------------------------------------
create table if not exists public.contribution_logs (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  plan_id        uuid not null references public.contribution_plans(id) on delete cascade,
  asset_id       uuid not null references public.assets(id) on delete cascade,
  executed_date  date not null,
  added_amount   numeric not null,
  added_quantity numeric not null,
  unit_price     numeric not null,
  created_at     timestamptz not null default now(),
  unique (plan_id, executed_date)  -- 同日二重加算を防止（べき等性）
);
create index if not exists idx_logs_user on public.contribution_logs(user_id);

-- ---------------------------------------------------------------------
-- transactions : 売買記録（実現損益の集計用）
-- ---------------------------------------------------------------------
create table if not exists public.transactions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  asset_id   uuid not null references public.assets(id) on delete cascade,
  type       text not null,        -- buy / sell
  quantity   numeric not null,
  price      numeric not null,
  trade_date date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists idx_tx_user on public.transactions(user_id);

-- ---------------------------------------------------------------------
-- snapshots : 日次総資産スナップショット（資産推移グラフ用）
-- ---------------------------------------------------------------------
create table if not exists public.snapshots (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  date        date not null,
  total_value numeric not null,
  total_cost  numeric not null,
  by_category jsonb,
  created_at  timestamptz not null default now(),
  unique (user_id, date)
);
create index if not exists idx_snap_user on public.snapshots(user_id, date);

-- =====================================================================
-- 行レベルセキュリティ（RLS） : 各ユーザーは自分の行のみ操作可能
-- =====================================================================
alter table public.profiles            enable row level security;
alter table public.accounts            enable row level security;
alter table public.assets              enable row level security;
alter table public.contribution_plans  enable row level security;
alter table public.contribution_logs   enable row level security;
alter table public.transactions        enable row level security;
alter table public.snapshots           enable row level security;

-- profiles
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

-- 汎用ポリシー（user_id = auth.uid()）
do $$
declare t text;
begin
  foreach t in array array['accounts','assets','contribution_plans','contribution_logs','transactions','snapshots']
  loop
    execute format('drop policy if exists "own rows" on public.%I;', t);
    execute format(
      'create policy "own rows" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id);',
      t
    );
  end loop;
end $$;

-- 注：cron バッチは service_role キーで接続するため RLS をバイパスします。
-- service_role キーはサーバー環境変数でのみ保持し、クライアントへ露出させないこと。
