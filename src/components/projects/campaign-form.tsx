"use client";

import { useActionState } from "react";
import { createCampaignWithState } from "@/lib/actions/campaigns";
import { FeatureUpgradeButton } from "@/components/billing/plan-upgrade-provider";

const initialState: { error?: string; success?: string } = {};

export function CampaignForm({ projectId }: { projectId: string }) {
  const [state, action, pending] = useActionState(createCampaignWithState, initialState);
  return (
    <form action={action} className="mt-5 flex flex-col gap-3 sm:flex-row">
      <input type="hidden" name="project_id" value={projectId} />
      <label className="sr-only" htmlFor="campaign-name">Campaign name</label>
      <input id="campaign-name" name="name" required placeholder="Campaign name" className="flex-1 rounded-xl border border-[var(--pitlo-stone)] px-4 py-3 outline-none focus:border-[var(--pitlo-clay-ink)]" />
      <FeatureUpgradeButton
        feature="campaignBuilder"
        type="submit"
        disabled={pending}
        className="rounded-xl bg-[var(--pitlo-ink)] px-5 py-3 font-semibold text-white hover:bg-[#2b3d32] disabled:opacity-60"
      >
        {pending ? "Creating..." : "Create draft campaign"}
      </FeatureUpgradeButton>
      {state.error && <p role="alert" className="text-sm text-[var(--pitlo-error-ink)] sm:self-center">{state.error}</p>}
      {state.success && <p role="status" className="text-sm text-[var(--pitlo-olive-ink)] sm:self-center">{state.success}</p>}
    </form>
  );
}
