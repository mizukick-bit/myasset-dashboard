import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import NavBar from "@/components/NavBar";
import PlanManager from "@/components/PlanManager";
import { Asset, ContributionPlan } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PlansPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: plans }, { data: assets }] = await Promise.all([
    supabase.from("contribution_plans").select("*").order("created_at", { ascending: true }),
    supabase.from("assets").select("*").order("created_at", { ascending: true }),
  ]);

  return (
    <>
      <NavBar email={user.email ?? undefined} />
      <main className="max-w-5xl mx-auto px-4 py-6">
        <PlanManager
          initialPlans={(plans ?? []) as ContributionPlan[]}
          assets={(assets ?? []) as Asset[]}
        />
      </main>
    </>
  );
}
