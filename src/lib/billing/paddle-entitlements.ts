import "server-only";

import { planKeyFromId, paddleSubscriptionHasEntitlement } from "@/lib/billing/config";
import { createAdminClient } from "@/lib/supabase/server-internal";

type SubscriptionForEntitlement = {
  plan_id: string;
  status: string;
  cancelled: boolean;
  provider_subscription_id: string | null;
};

export async function resolvePaddleEntitledPlan(
  subscription: SubscriptionForEntitlement | null | undefined,
) {
  if (!subscription) return "free";

  let latestTransactionStatus: string | null = null;
  if (
    (subscription.status === "active" || subscription.status === "trialing") &&
    subscription.provider_subscription_id
  ) {
    const { data, error } = await createAdminClient()
      .from("paddle_transactions")
      .select("status")
      .eq("subscription_id", subscription.provider_subscription_id)
      .not("paddle_last_event_at", "is", null)
      .order("paddle_last_event_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error("Could not verify the latest Paddle payment:", error.code);
      return "free";
    }
    latestTransactionStatus = data?.status ?? null;
  }

  return paddleSubscriptionHasEntitlement(
    subscription,
    latestTransactionStatus,
  )
    ? planKeyFromId(subscription.plan_id)
    : "free";
}
