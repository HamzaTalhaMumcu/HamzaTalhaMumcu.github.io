export type Plan = {
  key: "free" | "starter" | "pro" | "x";
  name: string;
  price: string;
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
    analyses: "10 AI analyses / month",
    projects: "Up to 3 projects",
    features: ["Product insights", "Campaign strategy", "Starter hooks and ad copy"],
    status: "current",
    badge: "Your current plan",
  },
  {
    key: "starter",
    name: "Starter",
    price: "$19.99",
    cadence: "per month",
    description: "For small but active businesses building campaigns consistently.",
    analyses: "50 AI analyses / month",
    projects: "Up to 20 projects",
    features: ["Everything in Free", "50 AI analyses each month", "Up to 20 projects"],
    status: "current",
    badge: "Available with Paddle",
  },
  {
    key: "pro",
    name: "Pro",
    price: "$49.99",
    cadence: "per month",
    description: "For established businesses that need a reliable creative partner.",
    analyses: "200 AI analyses / month",
    projects: "Unlimited projects",
    features: ["200 AI analyses each month", "Unlimited projects", "Advanced campaign workspace"],
    status: "current",
    badge: "Available with Paddle",
  },
  {
    key: "x",
    name: "Advanced",
    price: "$99.99",
    cadence: "per month",
    description: "For teams creating and testing advertising at scale.",
    analyses: "1,000 AI analyses / month",
    projects: "Unlimited projects",
    features: ["1,000 AI analyses each month", "Unlimited projects", "Priority access to new workflows"],
    status: "current",
    badge: "Available with Paddle",
  },
];
