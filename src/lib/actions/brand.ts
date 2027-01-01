"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { resolvePaddleEntitledPlan } from "@/lib/billing/paddle-entitlements";
import { hasPlanFeature } from "@/lib/billing/plan-access";

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim() || null;
}

export async function saveBrandProfile(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("You must be signed in to save brand context.");
  const { data: subscription, error: subscriptionError } = await supabase
    .from("subscriptions")
    .select("plan_id, status, cancelled, provider_subscription_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (subscriptionError) throw new Error("Could not verify your PITLO plan.");
  const activePlan = await resolvePaddleEntitledPlan(subscription);
  const hasFullBrandBrain = hasPlanFeature(activePlan, "fullBrandBrain");
  if (
    !hasFullBrandBrain &&
    ["brand_values", "preferred_words", "avoid_words"].some((key) => text(formData, key))
  ) {
    throw new Error("Full Brand Brain fields require the Starter plan or higher.");
  }

  const values = {
    brand_name: text(formData, "brand_name"),
    brand_description: text(formData, "brand_description"),
    brand_voice: text(formData, "brand_voice"),
    ...(hasFullBrandBrain
      ? {
          brand_values: text(formData, "brand_values"),
          preferred_words: text(formData, "preferred_words"),
          avoid_words: text(formData, "avoid_words"),
        }
      : {}),
  };
  const { error } = await supabase.from("profiles").update(values).eq("id", user.id);
  if (error) {
    console.error("Could not save brand context:", error.code ?? "unknown_error");
    throw new Error("Could not save brand context. Please try again.");
  }
  revalidatePath("/profile");
}

export async function saveBrandProfileWithState(
  _previousState: { error?: string; success?: string },
  formData: FormData,
) {
  try {
    await saveBrandProfile(formData);
    return { success: "Brand context saved." };
  } catch (error) {
    console.error(
      "Could not save brand context:",
      error instanceof Error ? error.name : "unknown_error",
    );
    return { error: error instanceof Error ? error.message : "Could not save brand context." };
  }
}
