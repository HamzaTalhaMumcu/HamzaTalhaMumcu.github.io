import type { BillingPeriod, PaidPlanKey } from "@/lib/billing/plan-access";

export type PaddleTierKey = "starter" | "pro" | "x";

export interface Tier {
  key: PaddleTierKey;
  name: "Starter" | "Pro" | "Advanced";
  description: string;
  features: string[];
  priceAmountUsd: Record<BillingPeriod, string>;
  productId: string;
  priceId: Record<BillingPeriod, string>;
}

export const paddleTiers: Tier[] = [
  {
    key: "starter",
    name: "Starter",
    description: "For small businesses building campaigns consistently.",
    priceAmountUsd: { month: "1999", year: "19990" },
    productId: process.env.NEXT_PUBLIC_PADDLE_PRODUCT_STARTER_ID?.trim() ?? "",
    features: [
      "50 AI analyses each month",
      "Up to 20 projects",
      "Campaign strategy and ad copy",
    ],
    priceId: {
      month: process.env.NEXT_PUBLIC_PADDLE_PRICE_STARTER_MONTHLY?.trim() ?? "",
      year: process.env.NEXT_PUBLIC_PADDLE_PRICE_STARTER_YEARLY?.trim() ?? "",
    },
  },
  {
    key: "pro",
    name: "Pro",
    description: "For established businesses that need more creative capacity.",
    priceAmountUsd: { month: "4999", year: "49990" },
    productId: process.env.NEXT_PUBLIC_PADDLE_PRODUCT_PRO_ID?.trim() ?? "",
    features: [
      "200 AI analyses each month",
      "Unlimited projects",
      "Advanced campaign workspace",
    ],
    priceId: {
      month: process.env.NEXT_PUBLIC_PADDLE_PRICE_PRO_MONTHLY?.trim() ?? "",
      year: process.env.NEXT_PUBLIC_PADDLE_PRICE_PRO_YEARLY?.trim() ?? "",
    },
  },
  {
    key: "x",
    name: "Advanced",
    description: "For teams creating and testing advertising at scale.",
    priceAmountUsd: { month: "9999", year: "99990" },
    productId: process.env.NEXT_PUBLIC_PADDLE_PRODUCT_ADVANCED_ID?.trim() ?? "",
    features: [
      "1,000 AI analyses each month",
      "Unlimited projects",
      "Priority access to new workflows",
    ],
    priceId: {
      month: process.env.NEXT_PUBLIC_PADDLE_PRICE_ADVANCED_MONTHLY?.trim() ?? "",
      year: process.env.NEXT_PUBLIC_PADDLE_PRICE_ADVANCED_YEARLY?.trim() ?? "",
    },
  },
];

export function paddleTierForProductId(productId: string) {
  return paddleTiers.find((tier) => tier.productId && tier.productId === productId);
}

export function paddleTierForPriceId(priceId: string): {
  tier: Tier;
  billingPeriod: BillingPeriod;
} | null {
  for (const tier of paddleTiers) {
    for (const billingPeriod of ["month", "year"] as const) {
      if (tier.priceId[billingPeriod] && tier.priceId[billingPeriod] === priceId) {
        return { tier, billingPeriod };
      }
    }
  }
  return null;
}

export function paddleTierKeyForPlan(plan: PaidPlanKey): PaddleTierKey {
  return plan;
}
