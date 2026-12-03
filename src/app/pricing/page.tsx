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

function requiredEnv(name: "NEXT_PUBLIC_PADDLE_ENV" | "NEXT_PUBLIC_PADDLE_CLIENT_TOKEN") {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not configured.`);
  return value;
}

export default async function PricingRoute() {
  const requestHeaders = await headers();
  const countryCode = normalizePaddleCountryCode(
    requestHeaders.get("x-vercel-ip-country"),
  );

  const environment = requiredEnv("NEXT_PUBLIC_PADDLE_ENV");
  if (environment !== "production") {
    throw new Error('NEXT_PUBLIC_PADDLE_ENV must be exactly "production".');
  }
  const clientToken = requiredEnv("NEXT_PUBLIC_PADDLE_CLIENT_TOKEN");
  if (!clientToken.startsWith("live_")) {
    throw new Error("NEXT_PUBLIC_PADDLE_CLIENT_TOKEN must be a live client-side token.");
  }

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
