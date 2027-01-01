"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  isUpgradePath,
  normalizePlanKey,
  type BillingPeriod,
  type PlanKey,
} from "@/lib/billing/plan-access";
import { resolvePaddleEntitledPlan } from "@/lib/billing/paddle-entitlements";
import { paddleTiers, type Tier } from "@/lib/billing/paddle-tiers";
import {
  isAllowedPaddlePrice,
  type PaddlePriceSnapshot,
} from "@/lib/billing/paddle-checkout-validation";
import { getPaddleInstance } from "@/lib/paddle/get-paddle-instance";

type UpgradeFailure = { ok: false; error: string };
type AuthorizedUpgrade =
  | UpgradeFailure
  | {
      ok: true;
      supabase: Awaited<ReturnType<typeof createClient>>;
      subscription: {
        plan_id: string;
        status: string;
        cancelled: boolean;
        provider_subscription_id: string;
        provider_customer_id: string;
      };
      currentPlan: PlanKey;
      targetPlan: PlanKey;
      period: BillingPeriod;
      tier: Tier;
      priceId: string;
    };
type PaddleClient = ReturnType<typeof getPaddleInstance>;
type PaddleSubscription = Awaited<
  ReturnType<PaddleClient["subscriptions"]["get"]>
>;
type ValidatedUpgrade = UpgradeFailure | (Exclude<AuthorizedUpgrade, UpgradeFailure> & {
  paddle: PaddleClient;
  paddleSubscription: PaddleSubscription;
});

type UpgradeResult = {
  action: "charge" | "credit";
  amount: string;
  currencyCode: string;
};

function isBillingPeriod(value: string): value is BillingPeriod {
  return value === "month" || value === "year";
}

function isUpgradeResult(value: unknown): value is UpgradeResult {
  if (!value || typeof value !== "object") return false;
  const result = value as Record<string, unknown>;
  return (
    (result.action === "charge" || result.action === "credit") &&
    typeof result.amount === "string" &&
    /^\d{1,14}$/.test(result.amount) &&
    typeof result.currencyCode === "string" &&
    /^[A-Z]{3}$/.test(result.currencyCode)
  );
}

async function getAuthorizedUpgrade(
  target: string,
  period: string,
): Promise<AuthorizedUpgrade> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sign in to upgrade your plan." };
  if (!isBillingPeriod(period)) {
    return { ok: false, error: "Choose a valid billing period." };
  }

  const { data: subscription, error } = await supabase
    .from("subscriptions")
    .select("plan_id, status, cancelled, provider_subscription_id, provider_customer_id")
    .eq("user_id", user.id)
    .not("provider_subscription_id", "is", null)
    .in("status", ["active", "trialing", "past_due"])
    .eq("cancelled", false)
    .maybeSingle();
  if (error) {
    console.error("Could not verify the current subscription:", error.code);
    return {
      ok: false,
      error: "Could not verify your current subscription. Please try again.",
    };
  }
  if (!subscription?.provider_subscription_id || !subscription.provider_customer_id) {
    return {
      ok: false,
      error: "No active Paddle subscription was found for this account.",
    };
  }

  const currentPlan = await resolvePaddleEntitledPlan(subscription);
  const targetPlan = normalizePlanKey(target);
  const tier = paddleTiers.find((candidate) => candidate.key === targetPlan);
  const priceId = tier?.priceId[period];
  if (!isUpgradePath(currentPlan, targetPlan) || !tier?.productId || !priceId) {
    return { ok: false, error: "Choose a higher plan with a configured price." };
  }

  return {
    ok: true,
    supabase,
    subscription: {
      ...subscription,
      provider_subscription_id: subscription.provider_subscription_id,
      provider_customer_id: subscription.provider_customer_id,
    },
    currentPlan,
    targetPlan,
    period,
    tier,
    priceId,
  };
}

async function loadValidatedUpgrade(
  context: AuthorizedUpgrade,
): Promise<ValidatedUpgrade> {
  if (!context.ok) return context;

  const paddle = getPaddleInstance();
  const [price, paddleSubscription] = await Promise.all([
    paddle.prices.get(context.priceId),
    paddle.subscriptions.get(context.subscription.provider_subscription_id),
  ]);
  if (
    paddleSubscription.customerId !== context.subscription.provider_customer_id ||
    !["active", "trialing", "past_due"].includes(paddleSubscription.status)
  ) {
    return {
      ok: false,
      error: "The active Paddle subscription could not be verified.",
    };
  }

  const allowedPrice = {
    id: context.priceId,
    productId: context.tier.productId,
    amount: context.tier.priceAmountUsd[context.period],
    billingPeriod: context.period,
  };
  if (!isAllowedPaddlePrice(price as PaddlePriceSnapshot, allowedPrice)) {
    return {
      ok: false,
      error:
        "This Paddle price is not configured for the selected plan, period, and 7-day trial.",
    };
  }

  return { ...context, paddle, paddleSubscription } as const;
}

export async function previewPaddleSubscriptionUpgrade(
  targetPlan: string,
  billingPeriod: string,
) {
  try {
    const context = await loadValidatedUpgrade(
      await getAuthorizedUpgrade(targetPlan, billingPeriod),
    );
    if (!context.ok) return { error: context.error };

    const prorationBillingMode =
      context.paddleSubscription.status === "trialing"
        ? "do_not_bill"
        : "prorated_immediately";
    const preview = await context.paddle.subscriptions.previewUpdate(
      context.paddleSubscription.id,
      {
        items: [{ priceId: context.priceId, quantity: 1 }],
        prorationBillingMode,
      },
    );
    const summary = preview.updateSummary?.result;
    if (!summary) {
      return { error: "Paddle could not preview this plan change. No changes were made." };
    }

    return {
      success: true as const,
      summary: {
        action: summary.action,
        amount: summary.amount,
        currencyCode: summary.currencyCode,
      },
      billingPeriod: context.period,
      targetPlan: context.targetPlan,
    };
  } catch (error) {
    console.error(
      "Could not preview Paddle subscription upgrade:",
      error instanceof Error ? error.name : "unknown error",
    );
    return { error: "Could not preview this plan change. No changes were made." };
  }
}

export async function confirmPaddleSubscriptionUpgrade(
  targetPlan: string,
  billingPeriod: string,
  expectedSummary: unknown,
) {
  if (!isUpgradeResult(expectedSummary)) {
    return { error: "Review the latest plan-change amount before confirming." };
  }
  try {
    const context = await loadValidatedUpgrade(
      await getAuthorizedUpgrade(targetPlan, billingPeriod),
    );
    if (!context.ok) return { error: context.error };

    const prorationBillingMode =
      context.paddleSubscription.status === "trialing"
        ? "do_not_bill"
        : "prorated_immediately";
    const preview = await context.paddle.subscriptions.previewUpdate(
      context.paddleSubscription.id,
      {
        items: [{ priceId: context.priceId, quantity: 1 }],
        prorationBillingMode,
      },
    );
    const summary = preview.updateSummary?.result;
    if (
      !summary ||
      summary.action !== expectedSummary.action ||
      summary.amount !== expectedSummary.amount ||
      summary.currencyCode !== expectedSummary.currencyCode
    ) {
      return { error: "The plan-change amount changed. Review it again before confirming." };
    }

    await context.paddle.subscriptions.update(context.paddleSubscription.id, {
      items: [{ priceId: context.priceId, quantity: 1 }],
      prorationBillingMode,
      onPaymentFailure: "prevent_change",
    });
    revalidatePath("/profile");
    revalidatePath("/pricing");
    revalidatePath("/dashboard");
    return { success: true as const };
  } catch (error) {
    console.error(
      "Could not update Paddle subscription:",
      error instanceof Error ? error.name : "unknown error",
    );
    return { error: "Could not update your subscription. Please try again." };
  }
}
