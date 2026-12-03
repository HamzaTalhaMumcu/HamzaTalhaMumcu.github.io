export type PaddleTierKey = "starter" | "pro" | "x";

export interface Tier {
  key: PaddleTierKey;
  name: "Starter" | "Pro" | "Advanced";
  description: string;
  features: string[];
  monthlyPriceAmountUsd: string;
  productId: string;
  priceId: string;
}

export const paddleTiers: Tier[] = [
  {
    key: "starter",
    name: "Starter",
    description: "For small businesses building campaigns consistently.",
    monthlyPriceAmountUsd: "1999",
    productId: process.env.NEXT_PUBLIC_PADDLE_PRODUCT_STARTER_ID?.trim() ?? "",
    features: [
      "50 AI analyses each month",
      "Up to 20 projects",
      "Campaign strategy and ad copy",
    ],
    priceId: process.env.NEXT_PUBLIC_PADDLE_PRICE_STARTER_MONTHLY?.trim() ?? "",
  },
  {
    key: "pro",
    name: "Pro",
    description: "For established businesses that need more creative capacity.",
    monthlyPriceAmountUsd: "4999",
    productId: process.env.NEXT_PUBLIC_PADDLE_PRODUCT_PRO_ID?.trim() ?? "",
    features: [
      "200 AI analyses each month",
      "Unlimited projects",
      "Advanced campaign workspace",
    ],
    priceId: process.env.NEXT_PUBLIC_PADDLE_PRICE_PRO_MONTHLY?.trim() ?? "",
  },
  {
    key: "x",
    name: "Advanced",
    description: "For teams creating and testing advertising at scale.",
    monthlyPriceAmountUsd: "9999",
    productId: process.env.NEXT_PUBLIC_PADDLE_PRODUCT_ADVANCED_ID?.trim() ?? "",
    features: [
      "1,000 AI analyses each month",
      "Unlimited projects",
      "Priority access to new workflows",
    ],
    priceId:
      process.env.NEXT_PUBLIC_PADDLE_PRICE_ADVANCED_MONTHLY?.trim() ?? "",
  },
];

export function paddleTierForProductId(productId: string) {
  return paddleTiers.find((tier) => tier.productId && tier.productId === productId);
}
