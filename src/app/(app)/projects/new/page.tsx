import Link from "next/link";
import { redirect } from "next/navigation";
import { ProjectForm } from "@/components/projects/project-form";
import { PLAN_LIMITS } from "@/lib/billing/config";
import { resolvePaddleEntitledPlan } from "@/lib/billing/paddle-entitlements";
import { createClient } from "@/lib/supabase/server";

export default async function NewProjectPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ count, error: countError }, { data: subscription }] = await Promise.all([
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("subscriptions").select("plan_id, status, cancelled, provider_subscription_id").eq("user_id", user.id).maybeSingle(),
  ]);
  if (countError) throw new Error("Could not verify your current project limit.");
  const currentPlan = await resolvePaddleEntitledPlan(subscription);
  const limit = PLAN_LIMITS[currentPlan].projects;
  const projectLimitTargetPlan =
    (count ?? 0) >= limit
      ? currentPlan === "starter"
        ? "pro"
        : "starter"
      : undefined;

  return (
    <main className="pitlo-app-page pitlo-app-page--narrow mx-auto max-w-3xl px-6 py-12">
      <Link href="/dashboard" className="text-sm font-medium text-[var(--pitlo-muted)] hover:text-[var(--pitlo-clay-ink)]">← Back to projects</Link>
      <h1 className="mt-8 text-4xl font-semibold tracking-tight">Create a project</h1>
      <p className="mt-2 text-[var(--pitlo-muted)]">Give your product a home. You can add more detail anytime.</p>
      <div className="mt-8 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <ProjectForm projectLimitTargetPlan={projectLimitTargetPlan} />
      </div>
    </main>
  );
}
