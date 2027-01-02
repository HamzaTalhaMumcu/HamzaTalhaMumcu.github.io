import assert from "node:assert/strict";
import test from "node:test";
import {
  hasAuthenticatedCheckoutEmail,
  isAllowedPaddlePrice,
  isExpectedPreviewQuote,
  isPaddleOverlayDisplayMode,
  isSevenDayTrial,
  minorAmountToDecimalString,
  normalizePaddleCountryCode,
  previewQuotesMatch,
  resolveConfiguredSubscriptionTier,
  resolveCheckoutTier,
  validatePaddleCheckoutPreviews,
} from "./paddle-checkout-validation.ts";
import { paddleSubscriptionHasEntitlement } from "./config.ts";

const tiers = [
  {
    key: "starter",
    productId: "pro_starter",
    priceAmountUsd: { month: "1999", year: "19990" },
    priceId: { month: "pri_starter_month", year: "pri_starter_year" },
  },
  {
    key: "pro",
    productId: "pro_pro",
    priceAmountUsd: { month: "4999", year: "49990" },
    priceId: { month: "pri_pro_month", year: "pri_pro_year" },
  },
  {
    key: "x",
    productId: "pro_advanced",
    priceAmountUsd: { month: "9999", year: "99990" },
    priceId: { month: "pri_advanced_month", year: "pri_advanced_year" },
  },
];

function priceFor(tierIndex, billingPeriod = "month") {
  const tier = tiers[tierIndex];
  const interval = billingPeriod === "month" ? "month" : "year";
  return {
    price: {
      id: tier.priceId[billingPeriod],
      productId: tier.productId,
      status: "active",
      unitPrice: {
        amount: tier.priceAmountUsd[billingPeriod],
        currencyCode: "USD",
      },
      billingCycle: { interval, frequency: 1 },
      trialPeriod: { interval: "day", frequency: 7 },
    },
    allowed: {
      id: tier.priceId[billingPeriod],
      productId: tier.productId,
      amount: tier.priceAmountUsd[billingPeriod],
      billingPeriod,
    },
  };
}

test("resolves configured monthly and annual Starter, Pro, and Advanced prices", () => {
  for (const tier of tiers) {
    for (const period of ["month", "year"]) {
      assert.equal(resolveCheckoutTier(tier.key, period, tiers), tier);
      assert.equal(
        resolveCheckoutTier(tier.key, period, tiers).priceId[period],
        tier.priceId[period],
      );
    }
  }
});

test("rejects unknown plans and billing periods", () => {
  assert.equal(resolveCheckoutTier("unknown", "month", tiers), null);
  assert.equal(resolveCheckoutTier("starter", "weekly", tiers), null);
});

test("accepts only authenticated users with an email", () => {
  assert.equal(hasAuthenticatedCheckoutEmail("user@example.com"), true);
  assert.equal(hasAuthenticatedCheckoutEmail(undefined), false);
  assert.equal(hasAuthenticatedCheckoutEmail("  "), false);
});

test("recognizes Paddle's wide overlay checkout mode", () => {
  assert.equal(isPaddleOverlayDisplayMode("overlay"), true);
  assert.equal(isPaddleOverlayDisplayMode("wide-overlay"), true);
  assert.equal(isPaddleOverlayDisplayMode("inline"), false);
  assert.equal(isPaddleOverlayDisplayMode(undefined), false);
});

test("omits missing and unknown country codes sent to Paddle", () => {
  assert.equal(normalizePaddleCountryCode("gb"), "GB");
  assert.equal(normalizePaddleCountryCode(undefined), undefined);
  assert.equal(normalizePaddleCountryCode("XX"), undefined);
  assert.equal(normalizePaddleCountryCode("OTHERS"), undefined);
});

test("accepts each configured plan price only with the exact seven-day trial", () => {
  tiers.forEach((_, index) => {
    for (const period of ["month", "year"]) {
      const { price, allowed } = priceFor(index, period);
      assert.equal(isAllowedPaddlePrice(price, allowed), true);
    }
  });
});

test("accepts both Paddle representations of a seven-day trial", () => {
  assert.equal(isSevenDayTrial({ interval: "day", frequency: 7 }), true);
  assert.equal(isSevenDayTrial({ interval: "week", frequency: 1 }), true);
});

test("rejects absent, invalid, and non-seven-day trial periods", () => {
  for (const trial of [
    null,
    undefined,
    {},
    { interval: "day", frequency: 6 },
    { interval: "week", frequency: 2 },
    { interval: "month", frequency: 1 },
    { interval: "day", frequency: "7" },
    "7 days",
  ]) {
    assert.equal(isSevenDayTrial(trial), false);
  }
});

test("rejects an incorrect amount, currency, billing interval, trial, status, product, or ID", () => {
  const { price, allowed } = priceFor(0);
  const invalidPrices = [
    { ...price, unitPrice: { ...price.unitPrice, amount: "2000" } },
    { ...price, unitPrice: { ...price.unitPrice, currencyCode: "EUR" } },
    { ...price, billingCycle: { interval: "year", frequency: 1 } },
    { ...price, trialPeriod: null },
    { ...price, trialPeriod: { interval: "day", frequency: 6 } },
    { ...price, trialPeriod: { interval: "week", frequency: 2 } },
    { ...price, trialPeriod: { interval: "month", frequency: 1 } },
    { ...price, trialPeriod: { interval: "day", frequency: "7" } },
    { ...price, trialPeriod: { interval: "day", frequency: 14 } },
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
    assert.deepEqual(
      resolveConfiguredSubscriptionTier([{ price, quantity: 1 }], tiers),
      { tier, billingPeriod: "month", priceId: tier.priceId.month },
    );
  });

  const { price: annualPrice } = priceFor(1, "year");
  assert.deepEqual(
    resolveConfiguredSubscriptionTier([{ price: annualPrice, quantity: 1 }], tiers),
    { tier: tiers[1], billingPeriod: "year", priceId: tiers[1].priceId.year },
  );

  const { price } = priceFor(0);
  assert.equal(
    resolveConfiguredSubscriptionTier(
      [{ price: { ...price, status: "archived" }, quantity: 1 }],
      tiers,
    )?.tier,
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

test("subscription synchronization accepts historic prices without changing checkout trial validation", () => {
  const { price, allowed } = priceFor(0);
  const historicPrice = { ...price, trialPeriod: null };
  assert.equal(isAllowedPaddlePrice(historicPrice, allowed), false);
  assert.equal(
    resolveConfiguredSubscriptionTier(
      [{ price: historicPrice, quantity: 1 }],
      tiers,
    )?.tier,
    tiers[0],
  );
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

test("validates displayed prices separately from trial-adjusted totals for all six plan periods", () => {
  for (const tier of tiers) {
    for (const billingPeriod of ["month", "year"]) {
      const expectedQuote = {
        currencyCode: "USD",
        total: tier.priceAmountUsd[billingPeriod],
      };
      const priceId = tier.priceId[billingPeriod];
      const pricingPreview = {
        currencyCode: "USD",
        details: {
          lineItems: [
            {
              price: { id: priceId, productId: tier.productId },
              quantity: 1,
              totals: { total: tier.priceAmountUsd[billingPeriod] },
            },
          ],
        },
      };
      const transactionPreview = {
        currencyCode: "USD",
        items: [{ price: { id: priceId, productId: tier.productId } }],
        details: { totals: { total: "0" } },
      };

      assert.deepEqual(
        validatePaddleCheckoutPreviews(
          expectedQuote,
          { id: priceId, productId: tier.productId },
          pricingPreview,
          transactionPreview,
        ),
        {
          valid: true,
          checkoutQuote: { currencyCode: "USD", total: "0" },
        },
        `${tier.key} ${billingPeriod}`,
      );
      assert.equal(
        previewQuotesMatch(expectedQuote, {
          currencyCode: "USD",
          total: "0",
        }),
        false,
        `${tier.key} ${billingPeriod} trial-adjusted due-now total`,
      );
    }
  }
});

test("rejects pricing previews with a mismatched quote, catalog item, or quantity", () => {
  const expectedQuote = { currencyCode: "USD", total: "1999" };
  const expectedPrice = { id: "pri_starter_month", productId: "pro_starter" };
  const lineItem = {
    price: expectedPrice,
    quantity: 1,
    totals: { total: "1999" },
  };
  const preview = (items, currencyCode = "USD") => ({
    currencyCode,
    details: { lineItems: items },
  });

  const transactionPreview = {
    currencyCode: "USD",
    items: [{ price: expectedPrice }],
    details: { totals: { total: "0" } },
  };
  assert.deepEqual(
    validatePaddleCheckoutPreviews(
      expectedQuote,
      expectedPrice,
      preview([lineItem]),
      transactionPreview,
    ),
    { valid: true, checkoutQuote: { currencyCode: "USD", total: "0" } },
  );
  assert.deepEqual(
    validatePaddleCheckoutPreviews(
      { currencyCode: "USD", total: "2000" },
      expectedPrice,
      preview([lineItem]),
      transactionPreview,
    ),
    { valid: false, reason: "displayed_price_changed" },
  );
  assert.deepEqual(
    validatePaddleCheckoutPreviews(
      expectedQuote,
      expectedPrice,
      preview([{ ...lineItem, price: { ...expectedPrice, id: "pri_other" } }]),
      transactionPreview,
    ),
    { valid: false, reason: "displayed_price_changed" },
  );
  assert.deepEqual(
    validatePaddleCheckoutPreviews(
      expectedQuote,
      expectedPrice,
      preview([{ ...lineItem, price: { ...expectedPrice, productId: "pro_other" } }]),
      transactionPreview,
    ),
    { valid: false, reason: "displayed_price_changed" },
  );
  assert.deepEqual(
    validatePaddleCheckoutPreviews(
      expectedQuote,
      expectedPrice,
      preview([{ ...lineItem, quantity: 2 }]),
      transactionPreview,
    ),
    { valid: false, reason: "displayed_price_changed" },
  );
  assert.deepEqual(
    validatePaddleCheckoutPreviews(
      expectedQuote,
      expectedPrice,
      preview([lineItem, lineItem]),
      transactionPreview,
    ),
    { valid: false, reason: "displayed_price_changed" },
  );
  assert.deepEqual(
    validatePaddleCheckoutPreviews(
      expectedQuote,
      expectedPrice,
      preview([lineItem], "EUR"),
      { ...transactionPreview, currencyCode: "EUR" },
    ),
    { valid: false, reason: "displayed_price_changed" },
  );
  assert.deepEqual(
    validatePaddleCheckoutPreviews(
      expectedQuote,
      expectedPrice,
      preview([lineItem]),
      { ...transactionPreview, currencyCode: "EUR" },
    ),
    { valid: false, reason: "transaction_preview_mismatch" },
  );
  assert.deepEqual(
    validatePaddleCheckoutPreviews(
      expectedQuote,
      expectedPrice,
      preview([lineItem]),
      { ...transactionPreview, items: [] },
    ),
    { valid: false, reason: "transaction_preview_mismatch" },
  );
});

test("normalizes Paddle minor-unit totals for Checkout event comparison", () => {
  assert.equal(minorAmountToDecimalString("1999", "USD"), "19.99");
  assert.equal(minorAmountToDecimalString("100", "JPY"), "100");
  assert.equal(minorAmountToDecimalString("1", "USD"), "0.01");
  assert.equal(minorAmountToDecimalString("1", "INVALID"), null);
});

test("grants active Paddle access only after a paid or completed transaction", () => {
  const activeSubscription = {
    status: "active",
    cancelled: false,
    provider_subscription_id: "sub_123",
  };
  assert.equal(paddleSubscriptionHasEntitlement(activeSubscription, "completed"), true);
  assert.equal(paddleSubscriptionHasEntitlement(activeSubscription, "paid"), true);
  for (const status of [null, "ready", "billed", "past_due", "canceled"]) {
    assert.equal(paddleSubscriptionHasEntitlement(activeSubscription, status), false);
  }
  assert.equal(
    paddleSubscriptionHasEntitlement(
      { ...activeSubscription, status: "trialing" },
      null,
    ),
    true,
  );
  assert.equal(
    paddleSubscriptionHasEntitlement(
      { ...activeSubscription, status: "trialing" },
      "past_due",
    ),
    false,
  );
  assert.equal(
    paddleSubscriptionHasEntitlement(
      { ...activeSubscription, status: "trialing" },
      "canceled",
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
