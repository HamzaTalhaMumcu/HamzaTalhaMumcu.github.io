import type { Metadata } from "next";
import Link from "next/link";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { MobileNav } from "@/components/layout/mobile-nav";
import { PlanUpgradeProvider } from "@/components/billing/plan-upgrade-provider";
import { createClient } from "@/lib/supabase/server";
import { resolvePaddleEntitledPlan } from "@/lib/billing/paddle-entitlements";
import { normalizePaddleCountryCode } from "@/lib/billing/paddle-checkout-validation";
import { headers } from "next/headers";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: subscription } = user
    ? await supabase
        .from("subscriptions")
        .select("plan_id, status, cancelled, provider_subscription_id")
        .eq("user_id", user.id)
        .maybeSingle()
    : { data: null };
  const requestHeaders = await headers();
  const currentPlan = await resolvePaddleEntitledPlan(subscription);
  const hasActiveSubscription = Boolean(
    subscription?.provider_subscription_id &&
      !subscription.cancelled &&
      ["active", "trialing", "past_due"].includes(subscription.status),
  );
  const countryCode = normalizePaddleCountryCode(
    requestHeaders.get("x-vercel-ip-country"),
  );

  return (
    <PlanUpgradeProvider
      currentPlan={currentPlan}
      customerEmail={user?.email ?? null}
      hasActiveSubscription={hasActiveSubscription}
      environment={process.env.NEXT_PUBLIC_PADDLE_ENV?.trim() ?? ""}
      clientToken={process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN?.trim() ?? ""}
      countryCode={countryCode}
    >
      <div className="min-h-screen bg-[#f7f7f5]">
        <header className="relative z-50 border-b border-[#e4e7e2] bg-white/80">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
            <Link href="/dashboard" className="text-xl font-bold tracking-tight">
              PITLO<span className="text-[#e45b35]">.</span>
            </Link>
            <nav className="hidden items-center gap-5 md:flex">
              <Link href="/dashboard" className="text-sm font-medium text-[#334038] hover:text-[#e45b35]">Projects</Link>
              <Link href="/profile" className="text-sm font-medium text-[#334038] hover:text-[#e45b35]">Profile</Link>
              <Link href="/support" className="text-sm font-medium text-[#334038] hover:text-[#e45b35]">Support</Link>
              <Link href="/feedback" className="text-sm font-medium text-[#334038] hover:text-[#e45b35]">Feedback</Link>
              <SignOutButton />
            </nav>
            <MobileNav />
          </div>
        </header>
        {children}
      </div>
    </PlanUpgradeProvider>
  );
}
