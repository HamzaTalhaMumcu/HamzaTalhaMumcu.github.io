import assert from "node:assert/strict";
import test from "node:test";
import {
  hasAuthenticatedCheckoutEmail,
  isAllowedPaddlePrice,
  isExpectedPreviewQuote,
  minorAmountToDecimalString,
  normalizePaddleCountryCode,
  previewQuotesMatch,
  resolveConfiguredSubscriptionTier,
  resolveMonthlyCheckoutTier,
} from "./paddle-checkout-validation.ts";
import { paddleSubscriptionHasEntitlement } from "./config.ts";

const tiers = [
  {
    key: "starter",
    productId: "pro_starter",
    monthlyPriceAmountUsd: "1999",
    priceId: "pri_starter",
  },
  {
    key: "pro",
    productId: "pro_pro",
    monthlyPriceAmountUsd: "4999",
    priceId: "pri_pro",
  },
  {
    key: "x",
    productId: "pro_advanced",
    monthlyPriceAmountUsd: "9999",
    priceId: "pri_advanced",
  },
];

function priceFor(tierIndex) {
  const tier = tiers[tierIndex];
  return {
    price: {
      id: tier.priceId,
      productId: tier.productId,
      status: "active",
      unitPrice: {
        amount: tier.monthlyPriceAmountUsd,
        currencyCode: "USD",
      },
      billingCycle: { interval: "month", frequency: 1 },
      trialPeriod: null,
    },
    allowed: {
      id: tier.priceId,
      productId: tier.productId,
      amount: tier.monthlyPriceAmountUsd,
    },
  };
}

test("allows the configured monthly Starter, Pro, and Advanced plans", () => {
  for (const tier of tiers) {
    assert.equal(
      resolveMonthlyCheckoutTier(tier.key, "month", tiers),
      tier,
    );
  }
});

test("rejects yearly billing and unknown plans", () => {
  assert.equal(resolveMonthlyCheckoutTier("starter", "year", tiers), null);
  assert.equal(resolveMonthlyCheckoutTier("unknown", "month", tiers), null);
});

test("accepts only authenticated users with an email", () => {
  assert.equal(hasAuthenticatedCheckoutEmail("user@example.com"), true);
  assert.equal(hasAuthenticatedCheckoutEmail(undefined), false);
  assert.equal(hasAuthenticatedCheckoutEmail("  "), false);
});

test("omits missing and unknown country codes sent to Paddle", () => {
  assert.equal(normalizePaddleCountryCode("gb"), "GB");
  assert.equal(normalizePaddleCountryCode(undefined), undefined);
  assert.equal(normalizePaddleCountryCode("XX"), undefined);
  assert.equal(normalizePaddleCountryCode("OTHERS"), undefined);
});

test("accepts each configured price only when all Paddle price fields match", () => {
  tiers.forEach((_, index) => {
    const { price, allowed } = priceFor(index);
    assert.equal(isAllowedPaddlePrice(price, allowed), true);
  });
});

test("rejects an incorrect amount, currency, billing interval, trial, status, product, or ID", () => {
  const { price, allowed } = priceFor(0);
  const invalidPrices = [
    { ...price, unitPrice: { ...price.unitPrice, amount: "2000" } },
    { ...price, unitPrice: { ...price.unitPrice, currencyCode: "EUR" } },
    { ...price, billingCycle: { interval: "year", frequency: 1 } },
    { ...price, trialPeriod: { interval: "week", frequency: 1 } },
    { ...price, status: "archived" },
    { ...price, productId: "pro_other" },
    { ...price, id: "pri_other" },
  ];

  for (const invalidPrice of invalidPrices) {
    assert.equal(isAllowedPaddlePrice(invalidPrice, allowed), false);
  }
});

test("accepts only a single configured subscription price at quantity one", () => {
  tiers.forEach((tier, index) => {
    const { price } = priceFor(index);
    assert.equal(
      resolveConfiguredSubscriptionTier([{ price, quantity: 1 }], tiers),
      tier,
    );
  });

  const { price } = priceFor(0);
  assert.equal(
    resolveConfiguredSubscriptionTier(
      [{ price: { ...price, status: "archived" }, quantity: 1 }],
      tiers,
    ),
    tiers[0],
  );
  assert.equal(resolveConfiguredSubscriptionTier([], tiers), null);
  assert.equal(
    resolveConfiguredSubscriptionTier(
      [{ price, quantity: 1 }, { price, quantity: 1 }],
      tiers,
    ),
    null,
  );
  assert.equal(
    resolveConfiguredSubscriptionTier([{ price, quantity: 2 }], tiers),
    null,
  );
  assert.equal(
    resolveConfiguredSubscriptionTier([{ quantity: 1 }], tiers),
    null,
  );
});

test("rejects subscription prices that differ from configured IDs or terms", () => {
  const { price } = priceFor(0);
  const mismatchedPrices = [
    { ...price, id: "pri_other" },
    { ...price, productId: "pro_other" },
    { ...price, unitPrice: { ...price.unitPrice, amount: "2000" } },
    { ...price, unitPrice: { ...price.unitPrice, currencyCode: "EUR" } },
    { ...price, billingCycle: { interval: "year", frequency: 1 } },
    { ...price, billingCycle: { interval: "month", frequency: 2 } },
    { ...price, trialPeriod: { interval: "week", frequency: 1 } },
  ];

  for (const mismatchedPrice of mismatchedPrices) {
    assert.equal(
      resolveConfiguredSubscriptionTier(
        [{ price: mismatchedPrice, quantity: 1 }],
        tiers,
      ),
      null,
    );
  }
});

test("rejects preview quotes that do not exactly match the server preview", () => {
  const serverQuote = { currencyCode: "USD", total: "1999" };
  assert.equal(isExpectedPreviewQuote(serverQuote), true);
  assert.equal(previewQuotesMatch(serverQuote, serverQuote), true);
  assert.equal(
    previewQuotesMatch({ currencyCode: "USD", total: "2000" }, serverQuote),
    false,
  );
  assert.equal(
    previewQuotesMatch({ currencyCode: "EUR", total: "1999" }, serverQuote),
    false,
  );
  assert.equal(isExpectedPreviewQuote({ currencyCode: "USD", total: "-1" }), false);
});

test("normalizes Paddle minor-unit totals for Checkout event comparison", () => {
  assert.equal(minorAmountToDecimalString("1999", "USD"), "19.99");
  assert.equal(minorAmountToDecimalString("100", "JPY"), "100");
  assert.equal(minorAmountToDecimalString("1", "USD"), "0.01");
  assert.equal(minorAmountToDecimalString("1", "INVALID"), null);
});

test("grants active Paddle access only after the latest transaction completed", () => {
  const activeSubscription = {
    status: "active",
    cancelled: false,
    provider_subscription_id: "sub_123",
  };
  assert.equal(paddleSubscriptionHasEntitlement(activeSubscription, "completed"), true);
  assert.equal(paddleSubscriptionHasEntitlement(activeSubscription, null), false);
  assert.equal(paddleSubscriptionHasEntitlement(activeSubscription, "past_due"), false);
  assert.equal(
    paddleSubscriptionHasEntitlement(
      { ...activeSubscription, status: "trialing" },
      null,
    ),
    false,
  );
  assert.equal(
    paddleSubscriptionHasEntitlement(
      { ...activeSubscription, status: "trialing" },
      "completed",
    ),
    true,
  );
  assert.equal(
    paddleSubscriptionHasEntitlement(
      { ...activeSubscription, cancelled: true },
      "completed",
    ),
    false,
  );
  assert.equal(
    paddleSubscriptionHasEntitlement(
      { ...activeSubscription, status: "paused" },
      "completed",
    ),
    false,
  );
  assert.equal(
    paddleSubscriptionHasEntitlement(
      { ...activeSubscription, provider_subscription_id: null },
      "completed",
    ),
    false,
  );
});
