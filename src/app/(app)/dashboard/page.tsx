import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PLAN_LIMITS } from "@/lib/billing/config";
import { resolvePaddleEntitledPlan } from "@/lib/billing/paddle-entitlements";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { q } = await searchParams;
  const search = q?.trim().toLowerCase() ?? "";
  const [
    { data: allProjects, error },
    { data: usage },
    { data: subscription },
  ] = await Promise.all([
    supabase
      .from("projects")
      .select("*")
      .eq("user_id", user?.id ?? "")
      .order("updated_at", { ascending: false }),
    supabase
      .from("ai_usage")
      .select("generations, period_start")
      .eq("user_id", user?.id ?? "")
      .maybeSingle(),
    supabase
      .from("subscriptions")
      .select("plan_id, status, cancelled, provider_subscription_id")
      .eq("user_id", user?.id ?? "")
      .maybeSingle(),
  ]);
  const projects = search
    ? allProjects?.filter((project) =>
        [
          project.name,
          project.product_url,
          project.product_description,
          project.ad_request,
        ].some((value) => value?.toLowerCase().includes(search)),
      )
    : allProjects;
  const activePlan = await resolvePaddleEntitledPlan(subscription);
  const quota = PLAN_LIMITS[activePlan].analyses;
  const currentPeriod = new Date().toISOString().slice(0, 7);
  const usageIsCurrent =
    typeof usage?.period_start === "string" &&
    usage.period_start.slice(0, 7) === currentPeriod;
  const used = usageIsCurrent ? usage.generations : 0;

  return (
    <main className="pitlo-app-page min-h-[calc(100vh-4.5rem)]">
      <header className="flex flex-col justify-between gap-6 border-b border-[#c9c7bd] pb-7 sm:flex-row sm:items-end">
        <div>
          <p className="pitlo-kicker">Workspace / Projects</p>
          <h1 className="pitlo-display mt-3 max-w-3xl text-4xl leading-tight sm:text-5xl">
            Make the next campaign easier to start.
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[#5f625a]">
            Keep product context, campaign thinking, and creative work in one
            place.
          </p>
        </div>
        <Link href="/projects/new" className="pitlo-primary-button shrink-0">
          New project <span aria-hidden="true">+</span>
        </Link>
      </header>

      <section
        aria-label="Workspace usage"
        className="mt-6 grid border-y border-[#c9c7bd] sm:grid-cols-3"
      >
        <div className="border-b border-[#c9c7bd] py-4 sm:border-b-0 sm:border-r sm:pr-5">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#74785c]">
            Projects
          </p>
          <p className="mt-2 text-3xl font-semibold">
            {allProjects?.length ?? 0}
          </p>
          <p className="mt-1 text-xs text-[#5f625a]">In this workspace</p>
        </div>
        <div className="border-b border-[#c9c7bd] py-4 sm:border-b-0 sm:border-r sm:px-5">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#74785c]">
            Analyses this month
          </p>
          <p className="mt-2 text-3xl font-semibold">
            {used}
            <span className="text-base font-normal text-[#5f625a]">
              {" "}
              / {quota}
            </span>
          </p>
          <p className="mt-1 text-xs text-[#5f625a]">Generations used</p>
        </div>
        <div className="py-4 sm:pl-5">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#74785c]">
            Available
          </p>
          <p className="mt-2 text-3xl font-semibold text-[#74785c]">
            {Math.max(0, quota - used)}
          </p>
          <p className="mt-1 text-xs text-[#5f625a]">Analyses this month</p>
        </div>
      </section>

      <section className="mt-9">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="pitlo-kicker">Your work</p>
            <h2 className="pitlo-display mt-2 text-3xl">Projects</h2>
          </div>
          <form
            className="flex w-full gap-2 sm:w-auto"
            method="get"
            role="search"
            aria-label="Search projects"
          >
            <label className="sr-only" htmlFor="project-search">
              Search projects
            </label>
            <input
              id="project-search"
              name="q"
              defaultValue={q ?? ""}
              placeholder="Search projects"
              className="min-w-0 flex-1 border border-[#c9c7bd] bg-[#faf9f5] px-3 py-2.5 text-sm sm:w-64"
            />
            <button type="submit" className="pitlo-secondary-button">
              Search
            </button>
          </form>
        </div>

        {error ? (
          <p
            role="alert"
            className="mt-5 border border-[#d95d38]/40 bg-[#fff0eb] p-4 text-sm"
          >
            Could not load projects. Refresh the page to try again.
          </p>
        ) : projects?.length ? (
          <div className="mt-5 border-y border-[#c9c7bd]">
            {projects.map((project) => (
              <Link
                key={project.id}
                href={`/projects/${project.id}`}
                className="group grid gap-2 border-b border-[#d9d7cd] py-5 last:border-b-0 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1.5fr)_auto] sm:items-center sm:gap-6"
              >
                <div className="min-w-0">
                  <h3 className="truncate font-semibold group-hover:text-[#d95d38]">
                    {project.name}
                  </h3>
                  <p className="mt-1 truncate text-xs text-[#5f625a]">
                    {project.product_url || "Product URL not added"}
                  </p>
                </div>
                <p className="line-clamp-2 text-sm leading-6 text-[#5f625a]">
                  {project.product_description ||
                    project.ad_request ||
                    "Add product details to get started."}
                </p>
                <span className="flex items-center justify-between gap-4 text-xs text-[#74785c] sm:text-right">
                  <span>
                    Updated{" "}
                    {new Date(project.updated_at).toLocaleDateString("en-US")}
                  </span>
                  <span
                    aria-hidden="true"
                    className="text-lg text-[#d95d38] group-hover:translate-x-1"
                  >
                    →
                  </span>
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="mt-5 grid border-y border-[#c9c7bd] lg:grid-cols-[1.2fr_.8fr]">
            <div className="py-8 pr-0 sm:py-10 lg:pr-10">
              <p className="font-mono text-sm text-[#d95d38]">01 / Start here</p>
              <h3 className="pitlo-display mt-4 max-w-xl text-3xl leading-tight">
                {search ? "No projects match that search." : "Create your first project."}
              </h3>
              <p className="mt-3 max-w-lg text-sm leading-6 text-[#5f625a]">
                {search
                  ? "Try another name, product URL, or description."
                  : "Add a product URL and a little context. PITLO will help organize the audience, strategy, and creative starting point."}
              </p>
              {search ? (
                <Link
                  href="/dashboard"
                  className="pitlo-secondary-button mt-6"
                >
                  Clear search
                </Link>
              ) : (
                <Link href="/projects/new" className="pitlo-primary-button mt-6">
                  Create a project <span aria-hidden="true">↗</span>
                </Link>
              )}
            </div>
            {!search && (
              <ol className="grid border-t border-[#c9c7bd] py-5 sm:grid-cols-3 lg:border-l lg:border-t-0 lg:pl-7">
                {[
                  ["01", "Add your product"],
                  ["02", "Review the direction"],
                  ["03", "Build the campaign"],
                ].map(([number, text]) => (
                  <li
                    key={number}
                    className="flex gap-3 py-3 text-sm sm:flex-col sm:py-0"
                  >
                    <span className="font-mono text-xs text-[#74785c]">
                      {number}
                    </span>
                    <span className="font-medium">{text}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
