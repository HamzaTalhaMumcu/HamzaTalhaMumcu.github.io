import type { Metadata } from "next";
import { headers } from "next/headers";
import { PricingPage } from "@/components/pricing/pricing-page";
import { SiteFooter } from "@/components/site-footer";
import { normalizePaddleCountryCode } from "@/lib/billing/paddle-checkout-validation";

export const metadata: Metadata = {
  title: "Pricing Plans",
  description:
    "Compare PITLO subscription plans and find the right tools for your advertising workflow.",
  alternates: { canonical: "/pricing" },
};

export default async function PricingRoute() {
  const environment = process.env.NEXT_PUBLIC_PADDLE_ENV?.trim();
  const clientToken = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN?.trim();

  if (environment !== "production" || !clientToken?.startsWith("live_")) {
    return (
      <>
        <main className="mx-auto min-h-screen max-w-3xl px-5 py-16 sm:px-6">
          <h1 className="text-4xl font-semibold tracking-tight">
            Plans for your advertising workflow.
          </h1>
          <p
            role="status"
            className="mt-6 rounded-xl border border-[#e4e7e2] bg-white px-4 py-4 text-[#647068]"
          >
            Subscriptions are temporarily unavailable while our payment system
            is being configured. Please try again later.
          </p>
        </main>
        <SiteFooter />
      </>
    );
  }

  const requestHeaders = await headers();
  const countryCode = normalizePaddleCountryCode(
    requestHeaders.get("x-vercel-ip-country"),
  );

  return (
    <>
      <PricingPage
        clientToken={clientToken}
        environment="production"
        countryCode={countryCode || undefined}
      />
      <SiteFooter />
    </>
  );
}
