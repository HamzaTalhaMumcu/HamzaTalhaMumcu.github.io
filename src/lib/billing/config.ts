export const PLAN_LIMITS = {
  free: { analyses: 3, projects: 1 },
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
  if (subscription.status === "trialing") {
    return !["past_due", "canceled"].includes(latestTransactionStatus ?? "trialing");
  }
  return latestTransactionStatus === "completed" || latestTransactionStatus === "paid";
}

export function hasExistingPaddleSubscription(
  subscription: {
    status: string | null;
    cancelled: boolean;
    provider_subscription_id: string | null;
  } | null | undefined,
) {
  return Boolean(
    subscription?.provider_subscription_id &&
      !subscription.cancelled &&
      ["active", "trialing", "past_due"].includes(subscription.status ?? ""),
  );
}

export function planKeyFromId(planId: string | null | undefined) {
  if (planId === "starter" || planId === "pro") return planId;
  if (planId === "x" || planId === "advanced") return "x";
  return "free";
}
