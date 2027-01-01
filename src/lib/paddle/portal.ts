"use server";

import { ApiError } from "@paddle/paddle-node-sdk";
import { getPaddleInstance } from "@/lib/paddle/get-paddle-instance";
import { createAdminClient } from "@/lib/supabase/server-internal";
import { createClient } from "@/lib/supabase/server";

export async function createPaddlePortalSession() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !user.email) {
    return { error: "Not authenticated" };
  }

  const admin = createAdminClient();
  const { data: customer, error } = await admin
    .from("customers")
    .select("customer_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error("Could not resolve Paddle customer:", error.code ?? "unknown_error");
    return { error: "Could not open the billing portal. Please try again." };
  }
  if (!customer?.customer_id) {
    return { error: "No Paddle customer" };
  }

  const subscriptionResult = await admin
    .from("subscriptions")
    .select("provider_subscription_id")
    .eq("provider_customer_id", customer.customer_id)
    .in("status", ["active", "trialing", "past_due"])
    .not("provider_subscription_id", "is", null);
  if (subscriptionResult.error) {
    console.error(
      "Could not resolve Paddle subscriptions:",
      subscriptionResult.error.code ?? "unknown_error",
    );
    return { error: "Could not open the billing portal. Please try again." };
  }

  const subscriptionIds = (subscriptionResult.data ?? [])
    .map((row) => row.provider_subscription_id)
    .filter((id): id is string => Boolean(id))
    .slice(0, 25);

  try {
    const paddle = getPaddleInstance();
    const session = await paddle.customerPortalSessions.create(
      customer.customer_id,
      subscriptionIds,
    );
    return { url: session.urls.general.overview };
  } catch (error) {
    if (error instanceof ApiError) {
      console.error("Paddle portal session failed:", error.code ?? "unknown_error");
      return { error: "Could not open the billing portal. Please try again." };
    }
    throw error;
  }
}
