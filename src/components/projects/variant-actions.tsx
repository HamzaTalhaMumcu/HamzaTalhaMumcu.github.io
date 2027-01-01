"use client";

import { useActionState } from "react";
import { generateMoreHooks } from "@/lib/actions/analysis";
import { FeatureUpgradeButton } from "@/components/billing/plan-upgrade-provider";

const initialState: { error?: string; success?: string } = {};

export function VariantActions({
  projectId,
  source,
}: {
  projectId: string;
  source: string;
}) {
  const [state, action, pending] = useActionState(generateMoreHooks, initialState);
  return (
    <form action={action} className="mt-4 border-t border-[var(--pitlo-line)] pt-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--pitlo-olive-ink)]">A/B test variants</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {[
          ["more-hooks", "Generate 3 more hooks"],
          ["aggressive", "Make it aggressive"],
          ["soft", "Make it soft/storytelling"],
        ].map(([mode, label]) => (
          <FeatureUpgradeButton key={mode} feature="additionalHookGeneration" type="submit" name="mode" value={mode} disabled={pending} className="rounded-lg border border-[var(--pitlo-stone)] px-3 py-1.5 text-xs font-semibold text-[var(--pitlo-muted)] hover:border-[var(--pitlo-clay-ink)] hover:text-[var(--pitlo-clay-ink)] disabled:opacity-50">
            {pending ? "Generating..." : label}
          </FeatureUpgradeButton>
        ))}
      </div>
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="source" value={source} />
      {state.error && <p role="alert" className="mt-2 text-xs text-[var(--pitlo-error-ink)]">{state.error}</p>}
      {state.success && <p role="status" className="mt-2 text-xs text-[var(--pitlo-olive-ink)]">{state.success}</p>}
    </form>
  );
}
