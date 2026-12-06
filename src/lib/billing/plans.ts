export type Plan = {
  key: "free" | "starter" | "pro" | "x";
  name: string;
  price: string;
  yearlyPrice?: string;
  cadence?: string;
  description: string;
  analyses: string;
  projects: string;
  features: string[];
  status: "current" | "planned" | "coming-soon";
  badge?: string;
};

export const plans: Plan[] = [
  {
    key: "free",
    name: "Free",
    price: "$0",
    cadence: "forever",
    description: "Explore the workflow and find your first strong angle.",
    analyses: "3 AI analyses / month",
    projects: "1 project",
    features: ["Product URL analysis", "Basic Brand Brain", "Basic strategy, hooks, and ad copy", "Analysis history"],
    status: "current",
    badge: "Your current plan",
  },
  {
    key: "starter",
    name: "Starter",
    price: "$19.99",
    yearlyPrice: "$199.90",
    cadence: "per month",
    description: "For small but active businesses building campaigns consistently.",
    analyses: "50 AI analyses / month",
    projects: "Up to 20 projects",
    features: ["Everything in Free", "Full Brand Brain and strategy", "2 creative styles", "Campaign builder"],
    status: "current",
    badge: "Available with Paddle",
  },
  {
    key: "pro",
    name: "Pro",
    price: "$49.99",
    yearlyPrice: "$499.90",
    cadence: "per month",
    description: "For established businesses that need a reliable creative partner.",
    analyses: "200 AI analyses / month",
    projects: "Unlimited projects",
    features: ["Everything in Starter", "Competitor analysis", "Advanced angles and extra hooks", "Visual briefs, UGC scripts, and exports"],
    status: "current",
    badge: "Available with Paddle",
  },
  {
    key: "x",
    name: "Advanced",
    price: "$99.99",
    yearlyPrice: "$999.90",
    cadence: "per month",
    description: "For teams creating and testing advertising at scale.",
    analyses: "1,000 AI analyses / month",
    projects: "Unlimited projects",
    features: ["Everything in Pro", "1,000 AI analyses each month", "Advanced capabilities as they are released"],
    status: "current",
    badge: "Available with Paddle",
  },
];
