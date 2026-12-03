export interface AllowedPaddlePrice {
  id: string;
  productId: string;
  amount: string;
}

export interface PaddlePriceSnapshot {
  id: string;
  productId: string;
  status: string;
  unitPrice: {
    amount: string;
    currencyCode: string;
  };
  billingCycle: {
    interval: string;
    frequency: number;
  } | null;
  trialPeriod: unknown | null;
}

export interface ExpectedPreviewQuote {
  currencyCode: string;
  total: string;
}

export function resolveMonthlyCheckoutTier<
  T extends {
    key: string;
    productId: string;
    monthlyPriceAmountUsd: string;
    priceId: string;
  },
>(planKey: string, billingPeriod: string, tiers: readonly T[]): T | null {
  if (billingPeriod !== "month") return null;

  const tier = tiers.find((candidate) => candidate.key === planKey);
  if (!tier?.productId || !tier.priceId) return null;
  return tier;
}

export function hasAuthenticatedCheckoutEmail(
  email: string | null | undefined,
): email is string {
  return Boolean(email?.trim());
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
  return (
    price.id === allowed.id &&
    price.productId === allowed.productId &&
    price.status === "active" &&
    price.unitPrice.currencyCode === "USD" &&
    price.unitPrice.amount === allowed.amount &&
    price.billingCycle?.interval === "month" &&
    price.billingCycle.frequency === 1 &&
    price.trialPeriod === null
  );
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
