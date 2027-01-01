"use client";

import { useActionState } from "react";
import { updateCampaign } from "@/lib/actions/campaigns";

type CampaignStatus = "draft" | "ready" | "archived";

const initialState: { error?: string; success?: string } = {};

export function CampaignEditForm({
  campaignId,
  projectId,
  name,
  status,
}: {
  campaignId: string;
  projectId: string;
  name: string;
  status: CampaignStatus;
}) {
  const [state, action, pending] = useActionState(updateCampaign, initialState);

  return (
    <form action={action} className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
      <input type="hidden" name="campaign_id" value={campaignId} />
      <input type="hidden" name="project_id" value={projectId} />
      <label className="text-sm font-medium text-[var(--pitlo-ink)]">
        Campaign name
        <input name="name" required maxLength={120} defaultValue={name} className="mt-2 w-full rounded-xl border border-[var(--pitlo-stone)] px-4 py-3 outline-none focus:border-[var(--pitlo-clay-ink)]" />
      </label>
      <label className="text-sm font-medium text-[var(--pitlo-ink)]">
        Status
        <select name="status" defaultValue={status} className="mt-2 w-full rounded-xl border border-[var(--pitlo-stone)] bg-white px-4 py-3 outline-none focus:border-[var(--pitlo-clay-ink)]">
          <option value="draft">Draft</option>
          <option value="ready">Ready</option>
          <option value="archived">Archived</option>
        </select>
      </label>
      <button type="submit" disabled={pending} className="rounded-xl bg-[var(--pitlo-ink)] px-5 py-3 font-semibold text-white hover:bg-[#2b3d32] disabled:cursor-not-allowed disabled:opacity-60">
        {pending ? "Saving..." : "Save changes"}
      </button>
      {state.error && <p role="alert" className="text-sm text-[var(--pitlo-error-ink)] sm:col-span-3">{state.error}</p>}
      {state.success && <p role="status" className="text-sm text-[var(--pitlo-olive-ink)] sm:col-span-3">{state.success}</p>}
    </form>
  );
}
