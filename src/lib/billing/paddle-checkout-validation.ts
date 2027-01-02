import type { BillingPeriod, PaidPlanKey } from "@/lib/billing/plan-access";

export interface AllowedPaddlePrice {
  id: string;
  productId: string;
  amount: string;
  billingPeriod: BillingPeriod;
}

export interface PaddlePriceSnapshot {
  id: string;
  productId: string;
  status: string | null;
  unitPrice: {
    amount: string;
    currencyCode: string;
  } | null;
  billingCycle: {
    interval: string;
    frequency: number;
  } | null;
  trialPeriod: unknown | null;
}

export interface PaddleSubscriptionPriceItem {
  price?: PaddlePriceSnapshot | null;
  quantity?: number | null;
}

export interface ExpectedPreviewQuote {
  currencyCode: string;
  total: string;
}

export function isSevenDayTrial(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;

  const trial = value as Record<string, unknown>;
  return (
    (trial.interval === "day" && trial.frequency === 7) ||
    (trial.interval === "week" && trial.frequency === 1)
  );
}

export function resolveCheckoutTier<
  T extends {
    key: PaidPlanKey;
    productId: string;
    priceAmountUsd: Record<BillingPeriod, string>;
    priceId: Record<BillingPeriod, string>;
  },
>(
  planKey: string,
  billingPeriod: string,
  tiers: readonly T[],
): T | null {
  if (billingPeriod !== "month" && billingPeriod !== "year") return null;

  const tier = tiers.find((candidate) => candidate.key === planKey);
  if (!tier?.productId || !tier.priceId[billingPeriod]) return null;
  return tier;
}

export function hasAuthenticatedCheckoutEmail(
  email: string | null | undefined,
): email is string {
  return Boolean(email?.trim());
}

export function isPaddleOverlayDisplayMode(
  displayMode: string | undefined,
): boolean {
  return displayMode === "overlay" || displayMode === "wide-overlay";
}

export function normalizePaddleCountryCode(
  value: string | null | undefined,
): string | undefined {
  const countryCode = value?.trim().toUpperCase();
  return countryCode && /^[A-Z]{2}$/.test(countryCode) && countryCode !== "XX"
    ? countryCode
    : undefined;
}

export function isAllowedPaddlePrice(
  price: PaddlePriceSnapshot,
  allowed: AllowedPaddlePrice,
): boolean {
  return price.status === "active" && hasExpectedPriceConfiguration(price, allowed);
}

function hasExpectedPriceConfiguration(
  price: PaddlePriceSnapshot,
  allowed: AllowedPaddlePrice,
  requireSevenDayTrial = true,
): boolean {
  return (
    price.id === allowed.id &&
    price.productId === allowed.productId &&
    price.unitPrice?.currencyCode === "USD" &&
    price.unitPrice.amount === allowed.amount &&
    price.billingCycle?.interval === allowed.billingPeriod &&
    price.billingCycle.frequency === 1 &&
    (!requireSevenDayTrial || isSevenDayTrial(price.trialPeriod))
  );
}

export function resolveConfiguredSubscriptionTier<
  T extends {
    key: PaidPlanKey;
    productId: string;
    priceAmountUsd: Record<BillingPeriod, string>;
    priceId: Record<BillingPeriod, string>;
  },
>(
  items: readonly PaddleSubscriptionPriceItem[],
  tiers: readonly T[],
): { tier: T; billingPeriod: BillingPeriod; priceId: string } | null {
  if (items.length !== 1 || items[0].quantity !== 1 || !items[0].price) {
    return null;
  }

  const price = items[0].price;
  for (const tier of tiers) {
    for (const billingPeriod of ["month", "year"] as const) {
      const priceId = tier.priceId[billingPeriod];
      if (
        tier.productId &&
        priceId &&
        hasExpectedPriceConfiguration(price, {
          id: priceId,
          productId: tier.productId,
          amount: tier.priceAmountUsd[billingPeriod],
          billingPeriod,
        }, false)
      ) {
        return { tier, billingPeriod, priceId };
      }
    }
  }
  return null;
}

export function isExpectedPreviewQuote(
  value: unknown,
): value is ExpectedPreviewQuote {
  if (!value || typeof value !== "object") return false;
  const quote = value as Record<string, unknown>;
  return (
    typeof quote.currencyCode === "string" &&
    /^[A-Z]{3}$/.test(quote.currencyCode) &&
    typeof quote.total === "string" &&
    /^\d{1,14}$/.test(quote.total)
  );
}

export function previewQuotesMatch(
  expected: unknown,
  actual: ExpectedPreviewQuote,
): expected is ExpectedPreviewQuote {
  return (
    isExpectedPreviewQuote(expected) &&
    expected.currencyCode === actual.currencyCode &&
    expected.total === actual.total
  );
}

type PaddlePricingPreviewSnapshot = {
  currencyCode: string;
  details: {
    lineItems: readonly {
      price: { id: string; productId: string };
      quantity: number;
      totals: { total: string };
    }[];
  };
};

type PaddleTransactionPreviewSnapshot<TCurrencyCode extends string> = {
  currencyCode: TCurrencyCode;
  items: readonly {
    price?: { id: string; productId: string } | null;
  }[];
  details: { totals: { total: string } };
};

type PaddleCheckoutPreviewValidation<TCurrencyCode extends string> =
  | {
      valid: true;
      checkoutQuote: { currencyCode: TCurrencyCode; total: string };
    }
  | {
      valid: false;
      reason: "displayed_price_changed" | "transaction_preview_mismatch";
    };

function paddlePricingPreviewMatchesExpectedQuote(
  expected: unknown,
  preview: PaddlePricingPreviewSnapshot,
  expectedPrice: { id: string; productId: string },
): boolean {
  if (preview.details.lineItems.length !== 1) return false;

  const [lineItem] = preview.details.lineItems;
  return (
    lineItem.price.id === expectedPrice.id &&
    lineItem.price.productId === expectedPrice.productId &&
    lineItem.quantity === 1 &&
    previewQuotesMatch(expected, {
      currencyCode: preview.currencyCode,
      total: lineItem.totals.total,
    })
  );
}

export function validatePaddleCheckoutPreviews<TCurrencyCode extends string>(
  expected: unknown,
  expectedPrice: { id: string; productId: string },
  pricingPreview: PaddlePricingPreviewSnapshot,
  transactionPreview: PaddleTransactionPreviewSnapshot<TCurrencyCode>,
): PaddleCheckoutPreviewValidation<TCurrencyCode> {
  if (
    !paddlePricingPreviewMatchesExpectedQuote(
      expected,
      pricingPreview,
      expectedPrice,
    )
  ) {
    return { valid: false, reason: "displayed_price_changed" };
  }

  const transactionPrice = transactionPreview.items[0]?.price;
  const checkoutQuote = {
    currencyCode: transactionPreview.currencyCode,
    total: transactionPreview.details.totals.total,
  };
  if (
    transactionPreview.items.length !== 1 ||
    transactionPrice?.id !== expectedPrice.id ||
    transactionPrice.productId !== expectedPrice.productId ||
    transactionPreview.currencyCode !== pricingPreview.currencyCode ||
    !isExpectedPreviewQuote(checkoutQuote)
  ) {
    return { valid: false, reason: "transaction_preview_mismatch" };
  }

  return { valid: true, checkoutQuote };
}

export function minorAmountToDecimalString(
  amount: string,
  currencyCode: string,
): string | null {
  if (!/^\d{1,14}$/.test(amount)) return null;

  let fractionDigits: number;
  try {
    const resolvedFractionDigits = new Intl.NumberFormat("en", {
      style: "currency",
      currency: currencyCode,
    }).resolvedOptions().maximumFractionDigits;
    if (resolvedFractionDigits === undefined) return null;
    fractionDigits = resolvedFractionDigits;
  } catch {
    return null;
  }

  if (fractionDigits === 0) return amount;
  const paddedAmount = amount.padStart(fractionDigits + 1, "0");
  const whole = paddedAmount.slice(0, -fractionDigits);
  const fraction = paddedAmount.slice(-fractionDigits).replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
}
