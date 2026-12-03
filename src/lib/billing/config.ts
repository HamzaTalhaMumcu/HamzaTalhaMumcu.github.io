export const PLAN_LIMITS = {
  free: { analyses: 10, projects: 3 },
  starter: { analyses: 50, projects: 20 },
  pro: { analyses: 200, projects: Number.POSITIVE_INFINITY },
  x: { analyses: 1000, projects: Number.POSITIVE_INFINITY },
} as const;

export function paddleSubscriptionGrantsAccess(status: string | null | undefined) {
  return status === "active" || status === "trialing";
}

export function paddleSubscriptionHasEntitlement(
  subscription: {
    status: string | null;
    cancelled: boolean;
    provider_subscription_id: string | null;
  },
  latestTransactionStatus: string | null,
) {
  if (subscription.cancelled || !paddleSubscriptionGrantsAccess(subscription.status)) {
    return false;
  }
  if (!subscription.provider_subscription_id) return false;
  return latestTransactionStatus === "completed";
}

export function planKeyFromId(planId: string | null | undefined) {
  if (planId === "starter" || planId === "pro") return planId;
  if (planId === "x" || planId === "advanced") return "x";
  return "free";
}
