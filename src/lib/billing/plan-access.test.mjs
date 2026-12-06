import assert from "node:assert/strict";
import test from "node:test";
import {
  availableUpgradePlans,
  FEATURE_MINIMUM_PLAN,
  filterCreativeContent,
  hasPlanFeature,
  PLAN_BENEFITS,
  resolveUpgradeScenario,
} from "./plan-access.ts";
import { PLAN_LIMITS } from "./config.ts";
import { paddleTiers } from "./paddle-tiers.ts";

const tiers = [
  {
    key: "starter",
    priceId: { month: "pri_starter_month", year: "pri_starter_year" },
  },
  {
    key: "pro",
    priceId: { month: "pri_pro_month", year: "pri_pro_year" },
  },
  {
    key: "x",
    priceId: { month: "pri_advanced_month", year: "pri_advanced_year" },
  },
];

const paths = [
  ["free", "starter"],
  ["free", "pro"],
  ["free", "x"],
  ["starter", "pro"],
  ["starter", "x"],
  ["pro", "x"],
];

test("supports all six valid upgrade paths for monthly and annual checkout", () => {
  for (const [currentPlan, targetPlan] of paths) {
    for (const billingPeriod of ["month", "year"]) {
      const scenario = resolveUpgradeScenario(
        currentPlan,
        targetPlan,
        billingPeriod,
        tiers,
        false,
      );
      assert.ok(scenario);
      assert.equal(scenario.currentPlan, currentPlan);
      assert.equal(scenario.targetPlan, targetPlan);
      assert.equal(scenario.billingPeriod, billingPeriod);
      assert.equal(
        scenario.priceId,
        tiers.find((tier) => tier.key === targetPlan).priceId[billingPeriod],
      );
      assert.deepEqual(scenario.benefits, PLAN_BENEFITS[targetPlan]);
      assert.equal(scenario.checkoutDestination, "paddle-checkout");
      assert.equal(scenario.trialDays, 7);
    }
  }
});

test("routes all 12 upgrade combinations for existing subscribers through subscription updates", () => {
  for (const [currentPlan, targetPlan] of paths) {
    for (const billingPeriod of ["month", "year"]) {
      const scenario = resolveUpgradeScenario(
        currentPlan,
        targetPlan,
        billingPeriod,
        tiers,
        true,
      );
      assert.ok(scenario);
      assert.equal(scenario.checkoutDestination, "subscription-update");
      assert.equal(scenario.trialDays, null);
      assert.equal(scenario.priceId, tiers.find((tier) => tier.key === targetPlan).priceId[billingPeriod]);
    }
  }
});

test("rejects same-plan and downgrade paths and only offers higher plans", () => {
  assert.deepEqual(availableUpgradePlans("free"), ["starter", "pro", "x"]);
  assert.deepEqual(availableUpgradePlans("starter"), ["pro", "x"]);
  assert.deepEqual(availableUpgradePlans("pro"), ["x"]);
  assert.deepEqual(availableUpgradePlans("x"), []);
  assert.equal(resolveUpgradeScenario("starter", "starter", "month", tiers, false), null);
  assert.equal(resolveUpgradeScenario("pro", "starter", "year", tiers, false), null);
});

test("central feature entitlements match the plan tiers", () => {
  assert.equal(hasPlanFeature("free", "productAnalysis"), true);
  assert.equal(hasPlanFeature("free", "fullStrategy"), false);
  assert.equal(hasPlanFeature("starter", "campaignBuilder"), true);
  assert.equal(hasPlanFeature("starter", "competitorAnalysis"), false);
  assert.equal(hasPlanFeature("pro", "exports"), true);
  assert.equal(hasPlanFeature("pro", "advancedCapabilities"), false);
  assert.equal(hasPlanFeature("x", "advancedCapabilities"), true);
  assert.equal(FEATURE_MINIMUM_PLAN.projectCreation, "starter");
});

test("upgrade benefit lists expand inherited features without placeholder rows", () => {
  for (const plan of ["starter", "pro", "x"]) {
    assert.ok(!PLAN_BENEFITS[plan].some((benefit) => benefit.startsWith("Everything in ")));
    for (const benefit of [
      "Product URL analysis",
      "Basic Brand Brain",
      "Basic advertising strategy",
      "Basic hooks and ad copy",
      "Analysis history",
    ]) {
      assert.ok(PLAN_BENEFITS[plan].includes(benefit));
    }
  }
  assert.ok(PLAN_BENEFITS.starter.includes("2 creative variation styles"));
  assert.ok(!PLAN_BENEFITS.pro.includes("2 creative variation styles"));
  assert.ok(PLAN_BENEFITS.pro.includes("4 creative variation styles"));
  assert.ok(PLAN_BENEFITS.x.includes("Full access to all existing features"));
});

test("premium visual briefs and UGC scripts are not persisted for lower plans", () => {
  const generated = {
    title: "Test hook",
    visualBrief: "Premium visual direction",
    ugcScript: "Premium video script",
  };
  assert.deepEqual(filterCreativeContent(generated, "free"), {
    title: "Test hook",
  });
  assert.deepEqual(filterCreativeContent(generated, "starter"), {
    title: "Test hook",
  });
  assert.deepEqual(filterCreativeContent(generated, "pro"), generated);
  assert.deepEqual(filterCreativeContent(generated, "x"), generated);
});

test("enforces the configured analysis and project quotas by plan", () => {
  assert.deepEqual(PLAN_LIMITS, {
    free: { analyses: 3, projects: 1 },
    starter: { analyses: 50, projects: 20 },
    pro: { analyses: 200, projects: Number.POSITIVE_INFINITY },
    x: { analyses: 1000, projects: Number.POSITIVE_INFINITY },
  });
});

test("configures the requested USD monthly and annual prices", () => {
  assert.deepEqual(
    Object.fromEntries(
      paddleTiers.map((tier) => [tier.key, tier.priceAmountUsd]),
    ),
    {
      starter: { month: "1999", year: "19990" },
      pro: { month: "4999", year: "49990" },
      x: { month: "9999", year: "99990" },
    },
  );
});
