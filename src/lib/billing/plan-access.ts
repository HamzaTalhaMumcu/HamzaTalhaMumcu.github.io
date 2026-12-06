export type PlanKey = "free" | "starter" | "pro" | "x";
export type PaidPlanKey = Exclude<PlanKey, "free">;
export type BillingPeriod = "month" | "year";

export const PLAN_ORDER: readonly PlanKey[] = [
  "free",
  "starter",
  "pro",
  "x",
];

export const PLAN_LABELS: Record<PlanKey, string> = {
  free: "Free",
  starter: "Starter",
  pro: "Pro",
  x: "Advanced",
};

const FREE_FEATURE_BENEFITS = [
  "Product URL analysis",
  "Basic Brand Brain",
  "Basic advertising strategy",
  "Basic hooks and ad copy",
  "Basic psychological angles",
  "Analysis history",
] as const;

const STARTER_FEATURE_BENEFITS = [
  ...FREE_FEATURE_BENEFITS,
  "Full Brand Brain",
  "Full advertising strategy",
  "2 creative variation styles",
  "Campaign builder",
] as const;

const PRO_FEATURE_BENEFITS = [
  ...STARTER_FEATURE_BENEFITS.filter(
    (benefit) => benefit !== "2 creative variation styles",
  ),
  "4 creative variation styles",
  "Competitor URL analysis",
  "Advanced psychological angles",
  "Additional hook generation",
  "Visual briefs and UGC/video scripts",
  "CSV and PDF exports",
] as const;

export const PLAN_BENEFITS: Record<PlanKey, readonly string[]> = {
  free: [
    "3 AI analyses each month",
    "1 project",
    "1 creative variation style",
    ...FREE_FEATURE_BENEFITS,
  ],
  starter: [
    "50 AI analyses each month",
    "Up to 20 projects",
    ...STARTER_FEATURE_BENEFITS,
  ],
  pro: ["200 AI analyses each month", "Unlimited projects", ...PRO_FEATURE_BENEFITS],
  x: [
    "1,000 AI analyses each month",
    "Unlimited projects",
    ...PRO_FEATURE_BENEFITS,
    "Full access to all existing features",
    "Advanced plan capabilities can be added here without changing the entitlement model",
  ],
};

export const FEATURE_MINIMUM_PLAN = {
  planUpgrade: "starter",
  projectCreation: "starter",
  productAnalysis: "free",
  basicBrandBrain: "free",
  fullBrandBrain: "starter",
  basicStrategy: "free",
  fullStrategy: "starter",
  basicHooks: "free",
  variationBalanced: "free",
  variationDirectResponse: "starter",
  variationEducational: "pro",
  variationContrarian: "pro",
  basicPsychologicalAngles: "free",
  advancedPsychologicalAngles: "pro",
  analysisHistory: "free",
  campaignBuilder: "starter",
  competitorAnalysis: "pro",
  additionalHookGeneration: "pro",
  visualBriefs: "pro",
  ugcScripts: "pro",
  exports: "pro",
  advancedCapabilities: "x",
} as const satisfies Record<string, PlanKey>;

export type FeatureKey = keyof typeof FEATURE_MINIMUM_PLAN;

export interface UpgradeScenario {
  currentPlan: PlanKey;
  targetPlan: PaidPlanKey;
  billingPeriod: BillingPeriod;
  priceId: string;
  benefits: readonly string[];
  checkoutDestination: "paddle-checkout" | "subscription-update";
  trialDays: 7 | null;
}

export function normalizePlanKey(value: string | null | undefined): PlanKey {
  if (value === "starter" || value === "pro") return value;
  if (value === "x" || value === "advanced") return "x";
  return "free";
}

export function hasPlanFeature(plan: PlanKey, feature: FeatureKey): boolean {
  return (
    PLAN_ORDER.indexOf(plan) >=
    PLAN_ORDER.indexOf(FEATURE_MINIMUM_PLAN[feature])
  );
}

export function filterCreativeContent(
  content: Record<string, string>,
  plan: PlanKey,
): Record<string, string> {
  if (hasPlanFeature(plan, "visualBriefs")) return content;
  return Object.fromEntries(
    Object.entries(content).filter(
      ([key]) => key !== "visualBrief" && key !== "ugcScript",
    ),
  );
}

export function isUpgradePath(
  currentPlan: PlanKey,
  targetPlan: PlanKey,
): targetPlan is PaidPlanKey {
  return (
    targetPlan !== "free" &&
    PLAN_ORDER.indexOf(targetPlan) > PLAN_ORDER.indexOf(currentPlan)
  );
}

export function availableUpgradePlans(currentPlan: PlanKey): PaidPlanKey[] {
  return PLAN_ORDER.filter(
    (plan): plan is PaidPlanKey => isUpgradePath(currentPlan, plan),
  );
}

export function resolveUpgradeScenario<
  T extends {
    key: PaidPlanKey;
    priceId: Record<BillingPeriod, string>;
  },
>(
  currentPlan: PlanKey,
  targetPlan: PlanKey,
  billingPeriod: BillingPeriod,
  tiers: readonly T[],
  hasActiveSubscription: boolean,
): UpgradeScenario | null {
  if (!isUpgradePath(currentPlan, targetPlan)) return null;
  const tier = tiers.find((candidate) => candidate.key === targetPlan);
  const priceId = tier?.priceId[billingPeriod];
  if (!priceId) return null;

  return {
    currentPlan,
    targetPlan,
    billingPeriod,
    priceId,
    benefits: PLAN_BENEFITS[targetPlan],
    checkoutDestination: hasActiveSubscription
      ? "subscription-update"
      : "paddle-checkout",
    trialDays: hasActiveSubscription ? null : 7,
  };
}
