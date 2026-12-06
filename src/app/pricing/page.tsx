import type { Metadata } from "next";
import { headers } from "next/headers";
import { PricingPage } from "@/components/pricing/pricing-page";
import { PlanUpgradeProvider } from "@/components/billing/plan-upgrade-provider";
import { SiteFooter } from "@/components/site-footer";
import { normalizePaddleCountryCode } from "@/lib/billing/paddle-checkout-validation";
import { resolvePaddleEntitledPlan } from "@/lib/billing/paddle-entitlements";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Pricing Plans",
  description:
    "Compare PITLO subscription plans and find the right tools for your advertising workflow.",
  alternates: { canonical: "/pricing" },
};

export default async function PricingRoute() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: subscription } = user
    ? await supabase
        .from("subscriptions")
        .select("plan_id, status, cancelled, provider_subscription_id")
        .eq("user_id", user.id)
        .maybeSingle()
    : { data: null };
  const currentPlan = await resolvePaddleEntitledPlan(subscription);
  const hasActiveSubscription = Boolean(
    subscription?.provider_subscription_id &&
      !subscription.cancelled &&
      ["active", "trialing", "past_due"].includes(subscription.status),
  );
  const requestHeaders = await headers();
  const countryCode = normalizePaddleCountryCode(
    requestHeaders.get("x-vercel-ip-country"),
  );
  const environment = process.env.NEXT_PUBLIC_PADDLE_ENV?.trim() ?? "";
  const clientToken = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN?.trim() ?? "";

  return (
    <>
      <PlanUpgradeProvider
        currentPlan={currentPlan}
        customerEmail={user?.email ?? null}
        hasActiveSubscription={hasActiveSubscription}
        environment={environment}
        clientToken={clientToken}
        countryCode={countryCode}
      >
        <PricingPage
          clientToken={clientToken}
          environment={environment}
          countryCode={countryCode}
          customerEmail={user?.email ?? null}
          isAuthenticated={Boolean(user)}
          hasActiveSubscription={hasActiveSubscription}
        />
      </PlanUpgradeProvider>
      <SiteFooter />
    </>
  );
}
