import type { Metadata } from "next";
import Link from "next/link";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { MobileNav } from "@/components/layout/mobile-nav";
import { PlanUpgradeProvider } from "@/components/billing/plan-upgrade-provider";
import { createClient } from "@/lib/supabase/server";
import { hasExistingPaddleSubscription } from "@/lib/billing/config";
import { resolvePaddleEntitledPlan } from "@/lib/billing/paddle-entitlements";
import { normalizePaddleCountryCode } from "@/lib/billing/paddle-checkout-validation";
import { headers } from "next/headers";

const navigation = [
  { href: "/dashboard", label: "Projects", marker: "01" },
  { href: "/profile", label: "Account & billing", marker: "02" },
  { href: "/feedback", label: "Send feedback", marker: "03" },
];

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
  const hasActiveSubscription = hasExistingPaddleSubscription(subscription);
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
      <div className="pitlo-app-shell">
        <aside className="pitlo-app-sidebar" aria-label="Workspace navigation">
          <Link href="/dashboard" className="text-xl font-bold tracking-tight text-[var(--pitlo-ink)]">
            PITLO<span className="text-[#d95d38]">.</span>
          </Link>
          <p className="mt-10 px-3 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-[#74785c]">
            Workspace
          </p>
          <nav className="mt-3 flex flex-col gap-1">
            {navigation.map((item) => (
              <Link key={item.href} href={item.href} className="pitlo-nav-link">
                <span className="font-mono text-[0.68rem] text-[#74785c]">{item.marker}</span>
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-auto border-t border-[#c9c7bd] pt-4">
            <SignOutButton />
            <p className="mt-4 px-3 text-xs text-[#5f625a]">Advertising &amp; business operations</p>
          </div>
        </aside>
        <div className="pitlo-app-main">
          <header className="pitlo-app-topbar relative z-50">
            <p className="hidden text-xs font-semibold uppercase tracking-[0.14em] text-[#74785c] sm:block">
              PITLO / Workspace
            </p>
            <Link href="/dashboard" className="text-lg font-bold tracking-tight text-[var(--pitlo-ink)] sm:hidden">
              PITLO<span className="text-[#d95d38]">.</span>
            </Link>
            <MobileNav />
            <span className="hidden text-sm text-[#5f625a] md:block">{user?.email ?? ""}</span>
          </header>
          {children}
        </div>
      </div>
    </PlanUpgradeProvider>
  );
}
