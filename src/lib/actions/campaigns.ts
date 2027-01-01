"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

function campaignCreateErrorMessage(code: string | undefined, message: string) {
  if (message.includes("campaign_builder_requires_starter")) {
    return "The campaign builder requires the Starter plan or higher.";
  }
  if (message.includes("strategy_required")) {
    return "Generate a strategy before creating a campaign.";
  }
  if (message.includes("project_not_found")) {
    return "Project could not be found.";
  }
  if (message.includes("invalid_campaign_name")) {
    return "Campaign name must be 120 characters or fewer.";
  }
  return code ? "Could not create draft campaign. Please try again." : "Could not create draft campaign.";
}

export async function createCampaign(formData: FormData) {
  const projectId = String(formData.get("project_id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  if (!projectId || !name) throw new Error("Campaign name and project are required.");
  if (name.length > 120) throw new Error("Campaign name must be 120 characters or fewer.");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("You must be signed in to create a campaign.");

  const { data: campaignId, error } = await supabase.rpc("create_draft_campaign", {
    p_project_id: projectId,
    p_user_id: user.id,
    p_name: name,
  });
  if (error || !campaignId) {
    console.error("Could not create draft campaign:", error?.code ?? "missing_campaign_id");
    throw new Error(campaignCreateErrorMessage(error?.code, error?.message ?? ""));
  }
  revalidatePath(`/projects/${projectId}`);
}

export async function createCampaignWithState(
  _previousState: { error?: string; success?: string },
  formData: FormData,
) {
  try {
    await createCampaign(formData);
    return { success: "Draft campaign created." };
  } catch (error) {
    console.error(
      "Could not create draft campaign:",
      error instanceof Error ? error.name : "unknown error",
    );
    return {
      error: error instanceof Error ? error.message : "Could not create draft campaign.",
    };
  }
}

export async function updateCampaign(
  _previousState: { error?: string; success?: string },
  formData: FormData,
) {
  const campaignId = String(formData.get("campaign_id") ?? "").trim();
  const projectId = String(formData.get("project_id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  const validStatuses = ["draft", "ready", "archived"] as const;
  if (!campaignId || !projectId || !name) return { error: "Campaign ID, project, and name are required." };
  if (!validStatuses.includes(status as (typeof validStatuses)[number])) return { error: "Invalid campaign status." };
  if (name.length > 120) return { error: "Campaign name must be 120 characters or fewer." };
  const nextStatus = status as (typeof validStatuses)[number];

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "You must be signed in to update a campaign." };

  const { error } = await supabase
    .from("campaigns")
    .update({ name, status: nextStatus })
    .eq("id", campaignId)
    .eq("project_id", projectId)
    .eq("user_id", user.id);
  if (error) {
    console.error("Could not update campaign:", error.code ?? "unknown_error");
    return { error: "Could not update campaign. Please try again." };
  }

  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/campaigns/${campaignId}`);
  return { success: "Campaign updated." };
}
