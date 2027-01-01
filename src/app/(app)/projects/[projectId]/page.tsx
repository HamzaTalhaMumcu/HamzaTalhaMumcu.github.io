import Link from "next/link";
import { notFound } from "next/navigation";
import { CampaignForm } from "@/components/projects/campaign-form";
import { CopyPasteCard } from "@/components/projects/copy-paste-card";
import { ExportResults } from "@/components/projects/export-results";
import { AnalyzeButton } from "@/components/projects/analyze-button";
import { ProjectForm } from "@/components/projects/project-form";
import { VariantActions } from "@/components/projects/variant-actions";
import { VariationStyleSelect } from "@/components/projects/variation-style-select";
import { FeatureUpgradeButton } from "@/components/billing/plan-upgrade-provider";
import { deleteProject } from "@/lib/actions/projects";
import { generateProjectInsights } from "@/lib/actions/analysis";
import { hasPlanFeature } from "@/lib/billing/plan-access";
import { resolvePaddleEntitledPlan } from "@/lib/billing/paddle-entitlements";
import { createClient } from "@/lib/supabase/server";
import {
  normalizeAdVariantContent,
  normalizePsychologicalAngles,
  normalizeTextArray,
} from "@/lib/supabase/types";
import type {
  AdVariant,
  AdvertisingStrategy,
  ProductAnalysis,
} from "@/lib/supabase/types";

function FeatureCard({
  feature,
  title,
  description,
  available,
}: {
  feature: "fullStrategy" | "advancedPsychologicalAngles" | "visualBriefs" | "ugcScripts" | "additionalHookGeneration" | "exports";
  title: string;
  description: string;
  available: boolean;
}) {
  return (
    <article className="rounded-2xl border border-[var(--pitlo-line)] bg-white p-5">
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-[var(--pitlo-muted)]">{description}</p>
      <FeatureUpgradeButton
        feature={feature}
        disabled={!available}
        className="mt-4 rounded-lg border border-[var(--pitlo-stone)] px-3 py-2 text-sm font-semibold text-[var(--pitlo-ink)] hover:border-[var(--pitlo-clay-ink)] hover:text-[var(--pitlo-clay-ink)] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {available ? "Open feature" : "Available after your first analysis"}
      </FeatureUpgradeButton>
    </article>
  );
}

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) notFound();

  const [{ data: project }, { data: subscription }] = await Promise.all([
    supabase
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .eq("user_id", user.id)
      .single(),
    supabase
      .from("subscriptions")
      .select("plan_id, status, cancelled, provider_subscription_id")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);
  if (!project) notFound();

  const [
    { data: analysis },
    { data: strategy },
    { data: variants },
    { data: analysisHistory },
    { data: campaigns },
  ] = await Promise.all([
    supabase
      .from("product_analyses")
      .select("*")
      .eq("project_id", projectId)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("advertising_strategies")
      .select("*")
      .eq("project_id", projectId)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("ad_variants")
      .select("*")
      .eq("project_id", projectId)
      .eq("user_id", user.id)
      .order("kind")
      .order("position"),
    supabase
      .from("product_analyses")
      .select("id, created_at, result, status")
      .eq("project_id", projectId)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("campaigns")
      .select("id, name, status, created_at")
      .eq("project_id", projectId)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const currentPlan = await resolvePaddleEntitledPlan(subscription);
  const insight = analysis as ProductAnalysis | null;
  const strategyPlan = strategy as AdvertisingStrategy | null;
  const ads = (variants ?? []) as AdVariant[];
  const canUseFullStrategy = hasPlanFeature(currentPlan, "fullStrategy");
  const canUseAdvancedPsychology = hasPlanFeature(
    currentPlan,
    "advancedPsychologicalAngles",
  );
  const canUseProOutputs = hasPlanFeature(currentPlan, "visualBriefs");
  const canUseCompetitors = hasPlanFeature(currentPlan, "competitorAnalysis");
  const creativeAds = ads.map((ad) => {
    const content = normalizeAdVariantContent(ad.content);
    return {
      ...ad,
      content: canUseProOutputs
        ? content
        : { ...content, visualBrief: undefined, ugcScript: undefined },
    };
  });
  const exportVariants = creativeAds.map((ad) => ({
    kind: ad.kind,
    content: ad.content,
  }));
  const history = (analysisHistory ?? []) as Array<
    Pick<ProductAnalysis, "id" | "created_at" | "result" | "status">
  >;

  const safeAnalysis = insight
    ? {
        ...insight.result,
        competitorInsights: canUseCompetitors
          ? normalizeTextArray(insight.result.competitorInsights)
          : [],
      }
    : null;
  const savedStrategy = strategyPlan?.result;
  const safeStrategy = savedStrategy
    ? {
        ...savedStrategy,
        channels: canUseFullStrategy
          ? normalizeTextArray(savedStrategy.channels)
          : normalizeTextArray(savedStrategy.channels).slice(0, 1),
        messagingPillars: canUseFullStrategy
          ? normalizeTextArray(savedStrategy.messagingPillars)
          : normalizeTextArray(savedStrategy.messagingPillars).slice(0, 1),
        creativeDirections: canUseFullStrategy
          ? normalizeTextArray(savedStrategy.creativeDirections)
          : normalizeTextArray(savedStrategy.creativeDirections).slice(0, 1),
        adAngles: canUseFullStrategy
          ? normalizeTextArray(savedStrategy.adAngles)
          : normalizeTextArray(savedStrategy.adAngles).slice(0, 1),
        psychologicalAngles: canUseAdvancedPsychology
          ? normalizePsychologicalAngles(savedStrategy.psychologicalAngles)
          : normalizePsychologicalAngles(savedStrategy.psychologicalAngles).slice(0, 1),
        visualBrief: canUseProOutputs ? savedStrategy.visualBrief ?? "" : "",
        ugcScript: canUseProOutputs ? savedStrategy.ugcScript ?? "" : "",
      }
    : null;

  const differentiators = normalizeTextArray(safeAnalysis?.differentiators);
  const competitorInsights = normalizeTextArray(safeAnalysis?.competitorInsights);
  const psychologicalAngles = safeStrategy?.psychologicalAngles ?? [];
  const messagingPillars = normalizeTextArray(safeStrategy?.messagingPillars);
  const adAngles = normalizeTextArray(safeStrategy?.adAngles);
  const channels = normalizeTextArray(safeStrategy?.channels);

  return (
    <main className="pitlo-app-page pitlo-project-workspace mx-auto max-w-5xl px-6 py-12">
      <Link href="/dashboard" className="text-sm font-medium text-[var(--pitlo-muted)] hover:text-[var(--pitlo-clay-ink)]">
        ← Back to projects
      </Link>
      <div className="mt-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--pitlo-clay-ink)]">Project workspace</p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">{project.name}</h1>
        </div>
        <form action={deleteProject}>
          <input type="hidden" name="project_id" value={project.id} />
          <button className="text-sm font-medium text-[var(--pitlo-clay-ink)] hover:text-[#7e2f21]">Delete project</button>
        </form>
      </div>

      <section className="mt-8 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-semibold">Product details</h2>
        <p className="mt-1 text-sm text-[var(--pitlo-muted)]">PITLO will visit this URL and use the page to understand the product.</p>
        <div className="mt-6"><ProjectForm project={project} /></div>
      </section>

      <section className="mt-6 rounded-3xl bg-[var(--pitlo-ink)] p-6 text-white shadow-xl sm:p-8">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#f0a084]">PITLO AI insight engine</p>
            <h2 className="mt-2 text-2xl font-semibold">
              {insight ? "Your AI marketing point of view" : "Turn a product URL into an advertising campaign"}
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-[var(--pitlo-stone)]">
              PITLO reads the product URL, understands the product, and creates the advertising strategy, hooks, and copy you need.
            </p>
          </div>
          <form action={generateProjectInsights} className="flex flex-col items-start gap-3">
            <input type="hidden" name="project_id" value={project.id} />
            <label className="text-xs text-[var(--pitlo-stone)]">
              Variation style
              <VariationStyleSelect />
            </label>
            <AnalyzeButton hasInsight={Boolean(insight)} />
            <FeatureUpgradeButton
              feature="competitorAnalysis"
              type="submit"
              name="analysis_mode"
              value="competitors"
              className="rounded-xl border border-white/30 px-4 py-2.5 text-sm font-semibold text-white hover:border-[#f0a084] hover:text-[#f0a084]"
            >
              Analyze competitor URLs
            </FeatureUpgradeButton>
            <p className="text-xs text-[var(--pitlo-stone)]">Your AI key is securely stored on the PITLO server.</p>
          </form>
        </div>
      </section>

      {!insight && (
        <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FeatureCard feature="fullStrategy" title="Full advertising strategy" description="Expand your plan with messaging pillars, creative directions, and a complete set of ad angles." available={false} />
          <FeatureCard feature="additionalHookGeneration" title="Additional hook generation" description="Generate more direct-response hooks and alternate creative directions." available={false} />
          <FeatureCard feature="advancedPsychologicalAngles" title="Advanced psychological angles" description="Unlock the full set of audience-specific psychological angles." available={false} />
          <FeatureCard feature="visualBriefs" title="Visual briefs" description="Get a practical visual brief for Canva or Figma." available={false} />
          <FeatureCard feature="ugcScripts" title="UGC and video scripts" description="Generate a concise short-form video or UGC script." available={false} />
          <FeatureCard feature="exports" title="CSV and PDF exports" description="Export your analysis, strategy, and creative variants." available={false} />
        </section>
      )}

      {insight && safeAnalysis && safeStrategy && (
        <div className="mt-6 space-y-6">
          <section className="grid gap-6 lg:grid-cols-2">
            <article className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
              <p className="text-sm font-semibold uppercase tracking-[0.15em] text-[var(--pitlo-clay-ink)]">Product read</p>
              <h2 className="mt-3 text-2xl font-semibold">{safeAnalysis.promise}</h2>
              <p className="mt-4 leading-7 text-[var(--pitlo-muted)]">{safeAnalysis.summary}</p>
              <div className="mt-6 rounded-2xl bg-[var(--pitlo-paper)] p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--pitlo-olive-ink)]">Best-fit audience</p>
                <p className="mt-2 font-medium">{safeAnalysis.audience}</p>
              </div>
              <p className="mt-5 text-sm leading-6 text-[var(--pitlo-muted)]"><strong className="text-[var(--pitlo-ink)]">Positioning:</strong> {safeAnalysis.positioning}</p>
              {differentiators.length > 0 && <p className="mt-5 text-sm leading-6 text-[var(--pitlo-muted)]"><strong className="text-[var(--pitlo-ink)]">Differentiators:</strong> {differentiators.join(" · ")}</p>}
              {canUseCompetitors && competitorInsights.length > 0 ? (
                <p className="mt-5 text-sm leading-6 text-[var(--pitlo-muted)]"><strong className="text-[var(--pitlo-ink)]">Competitor insights:</strong> {competitorInsights.join(" · ")}</p>
              ) : (
                <div className="mt-5 rounded-2xl border border-dashed border-[var(--pitlo-stone)] p-4">
                  <p className="font-semibold">Competitor URL analysis</p>
                  <p className="mt-1 text-sm text-[var(--pitlo-muted)]">Compare product positioning and messaging against competitor pages.</p>
                  <FeatureUpgradeButton feature="competitorAnalysis" className="mt-3 rounded-lg bg-[var(--pitlo-ink)] px-3 py-2 text-sm font-semibold text-white hover:bg-[#2b3d32]">Unlock competitor analysis</FeatureUpgradeButton>
                </div>
              )}
            </article>
            <article className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
              <p className="text-sm font-semibold uppercase tracking-[0.15em] text-[var(--pitlo-clay-ink)]">Campaign strategy</p>
              <h2 className="mt-3 text-xl font-semibold">{safeStrategy.objective}</h2>
              <div className="mt-5 rounded-2xl bg-[var(--pitlo-warm)] p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--pitlo-clay-ink)]">First test recommendation</p>
                <p className="mt-2 text-sm leading-6 text-[var(--pitlo-clay-ink)]">{safeStrategy.firstTestRecommendation ?? "No first-test recommendation saved."}</p>
              </div>
              <div className="mt-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--pitlo-olive-ink)]">Messaging pillars</p>
                <div className="mt-3 flex flex-wrap gap-2">{messagingPillars.map((item) => <span key={item} className="rounded-full bg-[var(--pitlo-success-bg)] px-3 py-1.5 text-sm font-medium text-[var(--pitlo-olive-ink)]">{item}</span>)}</div>
              </div>
              <div className="mt-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--pitlo-olive-ink)]">Ad angles</p>
                <div className="mt-3 flex flex-wrap gap-2">{adAngles.map((item) => <span key={item} className="rounded-full bg-[var(--pitlo-warm)] px-3 py-1.5 text-sm font-medium text-[var(--pitlo-clay-ink)]">{item}</span>)}</div>
              </div>
              <div className="mt-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--pitlo-olive-ink)]">Recommended channels</p>
                <ul className="mt-3 space-y-2 text-sm text-[var(--pitlo-muted)]">{channels.map((item) => <li key={item}>↗ {item}</li>)}</ul>
              </div>
              {!canUseFullStrategy && <FeatureUpgradeButton feature="fullStrategy" className="mt-5 rounded-lg border border-[var(--pitlo-stone)] px-3 py-2 text-sm font-semibold text-[var(--pitlo-ink)] hover:border-[var(--pitlo-clay-ink)]">Unlock full strategy</FeatureUpgradeButton>}
            </article>
          </section>

          <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.15em] text-[var(--pitlo-clay-ink)]">Direct-response angles</p>
            <h2 className="mt-3 text-2xl font-semibold">Psychological hooks and creative briefs</h2>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {psychologicalAngles.map((angle) => (
                <article key={angle.name} className="rounded-2xl bg-[var(--pitlo-paper)] p-4">
                  <p className="text-sm font-semibold text-[var(--pitlo-clay-ink)]">{angle.name}</p>
                  <p className="mt-2 text-sm text-[var(--pitlo-muted)]">{angle.painPoint}</p>
                  <div className="mt-3 space-y-2 text-sm">
                    <p><strong>Fear:</strong> {angle.hooks.fear}</p>
                    <p><strong>Curiosity:</strong> {angle.hooks.curiosity}</p>
                    <p><strong>Logic / ROI:</strong> {angle.hooks.roi}</p>
                    <p className="font-semibold text-[var(--pitlo-clay-ink)]">CTA: {angle.cta}</p>
                  </div>
                </article>
              ))}
            </div>
            {!canUseAdvancedPsychology && <FeatureUpgradeButton feature="advancedPsychologicalAngles" className="mt-4 rounded-lg border border-[var(--pitlo-stone)] px-3 py-2 text-sm font-semibold text-[var(--pitlo-ink)] hover:border-[var(--pitlo-clay-ink)]">Unlock advanced psychological angles</FeatureUpgradeButton>}
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <article className="rounded-2xl bg-[var(--pitlo-paper)] p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--pitlo-olive-ink)]">Visual brief for Canva / Figma</p>
                {canUseProOutputs ? (
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[var(--pitlo-ink)]">{safeStrategy.visualBrief || "No visual brief saved."}</p>
                ) : (
                  <>
                    <p className="mt-2 text-sm text-[var(--pitlo-muted)]">A practical visual direction for your next creative.</p>
                    <FeatureUpgradeButton feature="visualBriefs" className="mt-3 rounded-lg border border-[var(--pitlo-stone)] px-3 py-2 text-sm font-semibold text-[var(--pitlo-ink)] hover:border-[var(--pitlo-clay-ink)]">Unlock visual briefs</FeatureUpgradeButton>
                  </>
                )}
              </article>
              <article className="rounded-2xl bg-[var(--pitlo-paper)] p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--pitlo-olive-ink)]">Video / UGC script</p>
                {canUseProOutputs ? (
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[var(--pitlo-ink)]">{safeStrategy.ugcScript || "No UGC script saved."}</p>
                ) : (
                  <>
                    <p className="mt-2 text-sm text-[var(--pitlo-muted)]">A short video script with a hook and a focused message.</p>
                    <FeatureUpgradeButton feature="ugcScripts" className="mt-3 rounded-lg border border-[var(--pitlo-stone)] px-3 py-2 text-sm font-semibold text-[var(--pitlo-ink)] hover:border-[var(--pitlo-clay-ink)]">Unlock UGC scripts</FeatureUpgradeButton>
                  </>
                )}
              </article>
            </div>
          </section>

          <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.15em] text-[var(--pitlo-clay-ink)]">Creative lab</p>
            <h2 className="mt-3 text-2xl font-semibold">Hooks and ad copy to start from</h2>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {creativeAds.map((ad) => (
                <div key={ad.id}>
                  <CopyPasteCard title={ad.content.title ?? ""} body={ad.content.body ?? ""} cta={ad.content.cta} angle={ad.content.angle} />
                  <VariantActions projectId={project.id} source={[ad.content.title, ad.content.body, ad.content.cta].filter(Boolean).join("\n\n")} />
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.15em] text-[var(--pitlo-clay-ink)]">Exports</p>
                <h2 className="mt-2 text-xl font-semibold">Take your work with you</h2>
              </div>
              <ExportResults projectName={project.name} analysis={safeAnalysis} strategy={safeStrategy} variants={exportVariants} />
            </div>
            {!hasPlanFeature(currentPlan, "exports") && <p className="mt-3 text-sm text-[var(--pitlo-muted)]">CSV and PDF export are included with Pro and Advanced.</p>}
          </section>
        </div>
      )}

      <section className="mt-6 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.15em] text-[var(--pitlo-clay-ink)]">Campaign builder</p>
        <h2 className="mt-3 text-2xl font-semibold">Package this strategy and creative</h2>
        <CampaignForm projectId={project.id} />
        {campaigns?.length ? (
          <div className="mt-5 space-y-2">
            {campaigns.map((campaign) => (
              <Link key={campaign.id} href={`/projects/${projectId}/campaigns/${campaign.id}`} className="flex items-center justify-between rounded-xl bg-[var(--pitlo-paper)] px-4 py-3 text-sm transition hover:bg-[#e7e7df]">
                <span className="min-w-0 truncate font-medium">{campaign.name}</span>
                <span className="ml-4 shrink-0 capitalize text-[var(--pitlo-muted)]">{campaign.status}</span>
              </Link>
            ))}
          </div>
        ) : null}
      </section>

      {history.length > 1 && (
        <section className="mt-6 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-[0.15em] text-[var(--pitlo-clay-ink)]">Analysis history</p>
          <h2 className="mt-2 text-2xl font-semibold">Previous generations</h2>
          <div className="mt-5 divide-y divide-[var(--pitlo-line)]">
            {history.map((item, index) => (
              <article key={item.id} className="flex flex-col gap-2 py-4 first:pt-0 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="font-medium text-[var(--pitlo-ink)]">{index === 0 ? "Latest analysis" : `Generation ${history.length - index}`}</p>
                  <p className="mt-1 text-sm text-[var(--pitlo-muted)]">{item.result.summary}</p>
                </div>
                <time className="shrink-0 text-xs text-[var(--pitlo-olive-ink)]" dateTime={item.created_at}>{new Date(item.created_at).toLocaleString("en-US")}</time>
              </article>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
