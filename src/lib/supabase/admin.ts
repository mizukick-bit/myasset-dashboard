import { createClient } from "@supabase/supabase-js";

/**
 * service_role キーを用いた管理用クライアント（RLS をバイパス）。
 * cron バッチなどサーバー専用処理でのみ使用すること。
 * 絶対にクライアントへ import しないこと。
 */
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}
