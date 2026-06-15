import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import NavBar from "@/components/NavBar";
import AssetManager from "@/components/AssetManager";
import { Asset, Account } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AssetsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: assets }, { data: accounts }] = await Promise.all([
    supabase.from("assets").select("*").order("created_at", { ascending: true }),
    supabase.from("accounts").select("*").order("created_at", { ascending: true }),
  ]);

  return (
    <>
      <NavBar email={user.email ?? undefined} />
      <main className="max-w-5xl mx-auto px-4 py-6">
        <AssetManager
          initialAssets={(assets ?? []) as Asset[]}
          accounts={(accounts ?? []) as Account[]}
        />
      </main>
    </>
  );
}
