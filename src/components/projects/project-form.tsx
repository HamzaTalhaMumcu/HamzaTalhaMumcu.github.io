"use client";

import { FormEvent } from "react";
import { createProject, updateProject } from "@/lib/actions/projects";
import type { Project } from "@/lib/supabase/types";
import { SubmitButton } from "@/components/ui/submit-button";
import { FeatureUpgradeButton } from "@/components/billing/plan-upgrade-provider";
import type { PaidPlanKey } from "@/lib/billing/plan-access";

const urlMessage = "Enter a valid URL, for example https://example.com.";
const competitorMessage = "Enter valid competitor URLs, one per line, for example https://competitor.com.";

function isValidUrl(value: string) {
  try {
    const normalized = /^[a-z][a-z\d+\-.]*:\/\//i.test(value) ? value : `https://${value}`;
    const url = new URL(normalized);
    return url.protocol === "https:" && !url.username && !url.password && !url.port;
  } catch {
    return false;
  }
}

export function ProjectForm({
  project,
  projectLimitTargetPlan,
}: {
  project?: Project;
  projectLimitTargetPlan?: PaidPlanKey;
}) {
  const action = project ? updateProject : createProject;

  function validateCompetitors(event: FormEvent<HTMLFormElement>) {
    const field = event.currentTarget.elements.namedItem("competitors");
    if (!(field instanceof HTMLTextAreaElement)) return;
    const values = field.value.split(/\r?\n|,/).map((item) => item.trim()).filter(Boolean);
    const invalid = values.some((value) => !isValidUrl(value));
    field.setCustomValidity(invalid ? competitorMessage : "");
    if (invalid) {
      event.preventDefault();
      field.reportValidity();
    }
  }

  return (
    <form action={action} onSubmit={validateCompetitors} className="space-y-5">
      {project && <input type="hidden" name="project_id" value={project.id} />}
      <label className="block text-sm font-medium text-[var(--pitlo-ink)]">
        Project name
        <input name="name" required defaultValue={project?.name} placeholder="e.g. Acme Coffee" className="mt-2 w-full rounded-xl border border-[var(--pitlo-stone)] bg-white px-4 py-3 outline-none focus:border-[var(--pitlo-clay-ink)]" />
      </label>
      <label className="block text-sm font-medium text-[var(--pitlo-ink)]">
        Product URL
        <input
          name="product_url"
          required
          type="url"
          defaultValue={project?.product_url ?? ""}
          placeholder="https://yourproduct.com"
          title={urlMessage}
          onInvalid={(event) => event.currentTarget.setCustomValidity(urlMessage)}
          onInput={(event) => event.currentTarget.setCustomValidity("")}
          className="mt-2 w-full rounded-xl border border-[var(--pitlo-stone)] bg-white px-4 py-3 outline-none focus:border-[var(--pitlo-clay-ink)]"
        />
      </label>
      <label className="block text-sm font-medium text-[var(--pitlo-ink)]">
        What should the ad achieve? <span className="font-normal text-[var(--pitlo-olive-ink)]">(optional)</span>
        <textarea name="ad_request" rows={3} defaultValue={project?.ad_request ?? ""} placeholder="e.g. Launch a campaign for growing teams..." className="mt-2 w-full resize-none rounded-xl border border-[var(--pitlo-stone)] bg-white px-4 py-3 outline-none focus:border-[var(--pitlo-clay-ink)]" />
      </label>
      <label className="block text-sm font-medium text-[var(--pitlo-ink)]">
        Product description <span className="font-normal text-[var(--pitlo-olive-ink)]">(optional)</span>
        <textarea name="product_description" rows={4} defaultValue={project?.product_description ?? ""} placeholder="Add context that the URL may not explain..." className="mt-2 w-full resize-none rounded-xl border border-[var(--pitlo-stone)] bg-white px-4 py-3 outline-none focus:border-[var(--pitlo-clay-ink)]" />
      </label>
      <label className="block text-sm font-medium text-[var(--pitlo-ink)]">
        Competitor URLs <span className="font-normal text-[var(--pitlo-olive-ink)]">(optional, up to 5)</span>
        <textarea name="competitors" rows={3} defaultValue={project?.competitors?.join("\n") ?? ""} placeholder="One URL per line, e.g. https://competitor.com" onInput={(event) => event.currentTarget.setCustomValidity("")} className="mt-2 w-full resize-none rounded-xl border border-[var(--pitlo-stone)] bg-white px-4 py-3 outline-none focus:border-[var(--pitlo-clay-ink)]" />
      </label>
      {projectLimitTargetPlan ? (
        <div>
          <FeatureUpgradeButton
            feature="projectCreation"
            targetPlan={projectLimitTargetPlan}
            type="submit"
            className="rounded-xl bg-[var(--pitlo-clay-ink)] px-5 py-3 font-semibold text-white hover:bg-[var(--pitlo-clay-ink)]"
          >
            Unlock more project capacity
          </FeatureUpgradeButton>
          <p className="mt-2 text-sm text-[var(--pitlo-muted)]">Your current plan has reached its project limit.</p>
        </div>
      ) : (
        <SubmitButton idleLabel={project ? "Save changes" : "Create project"} pendingLabel={project ? "Saving..." : "Creating..."} className="rounded-xl bg-[var(--pitlo-clay-ink)] px-5 py-3 font-semibold text-white hover:bg-[var(--pitlo-clay-ink)]" />
      )}
    </form>
  );
}
