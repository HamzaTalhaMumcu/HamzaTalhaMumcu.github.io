"use server";

import { isIP } from "node:net";
import { ApiError, type CountryCode } from "@paddle/paddle-node-sdk";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { paddleTiers } from "@/lib/billing/paddle-tiers";
import type { BillingPeriod } from "@/lib/billing/plan-access";
import {
  hasAuthenticatedCheckoutEmail,
  isAllowedPaddlePrice,
  isExpectedPreviewQuote,
  minorAmountToDecimalString,
  normalizePaddleCountryCode,
  resolveCheckoutTier,
  validatePaddleCheckoutPreviews,
} from "@/lib/billing/paddle-checkout-validation";
import { getPaddleInstance } from "@/lib/paddle/get-paddle-instance";
import { signPaddleCheckoutIdentity } from "@/lib/paddle/identity";
import { resolvePaddleTransactionLocation } from "@/lib/paddle/paddle-diagnostics-core";
import {
  createDiagnosticPaddleTransaction,
  getDiagnosticPaddlePrice,
  previewDiagnosticPaddleTransaction,
  runPaddleCheckoutDiagnosticStage,
  startPaddleApiRootDiagnostics,
} from "@/lib/paddle/paddle-diagnostics";

export async function createPaddleCheckoutTransaction(
  planKey: string,
  billingPeriod: string,
  expectedQuote: unknown,
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !hasAuthenticatedCheckoutEmail(user.email)) {
    return { error: "Sign in to subscribe to a PITLO plan." };
  }

  const userEmail = user.email;

  if (billingPeriod !== "month" && billingPeriod !== "year") {
    return { error: "This billing period is not available for checkout." };
  }
  const period: BillingPeriod = billingPeriod;
  const tier = resolveCheckoutTier(planKey, period, paddleTiers);
  if (!tier || !isExpectedPreviewQuote(expectedQuote)) {
    return { error: "This plan is not available for checkout." };
  }

  const priceId = tier.priceId[period];

  const { data: existingSubscription, error: subscriptionError } = await supabase
    .from("subscriptions")
    .select("status, cancelled")
    .eq("user_id", user.id)
    .not("provider_subscription_id", "is", null)
    .in("status", ["active", "trialing", "past_due"])
    .eq("cancelled", false)
    .limit(1)
    .maybeSingle();
  if (subscriptionError) {
    console.error("Could not check the current Paddle subscription:", subscriptionError.code);
    return { error: "Could not verify your current plan. Please try again." };
  }
  if (existingSubscription) {
    return { error: "You already have a Paddle subscription. Manage it from your profile." };
  }

  try {
    const requestHeaders = await headers();
    const countryCode = normalizePaddleCountryCode(
      requestHeaders.get("x-vercel-ip-country"),
    );
    const forwardedIp = requestHeaders
      .get("x-forwarded-for")
      ?.split(",")[0]
      ?.trim();
    const customerIpAddress =
      forwardedIp && isIP(forwardedIp) !== 0 ? forwardedIp : undefined;
    const location = resolvePaddleTransactionLocation(
      countryCode,
      customerIpAddress,
    );
    const previewLocation = location.address
      ? {
          address: {
            countryCode: location.address.countryCode as CountryCode,
          },
        }
      : location.customerIpAddress
        ? { customerIpAddress: location.customerIpAddress }
        : {};
    const paddle = getPaddleInstance();
    startPaddleApiRootDiagnostics();
    const allowedPrice = {
      id: priceId,
      productId: tier.productId,
      amount: tier.priceAmountUsd[period],
      billingPeriod: period,
    };
    const price = await runPaddleCheckoutDiagnosticStage(
      "price_lookup",
      () => paddle.prices.get(priceId),
      () => getDiagnosticPaddlePrice(priceId),
    );

    if (!isAllowedPaddlePrice(price, allowedPrice)) {
      return {
        error: "This plan's price is unavailable or has changed. Please refresh and try again.",
      };
    }

    const pricingPreview = await paddle.pricingPreview.preview({
      items: [{ priceId, quantity: 1 }],
      ...previewLocation,
    });
    const transactionPreview = await runPaddleCheckoutDiagnosticStage(
      "transaction_preview",
      () =>
        paddle.transactions.preview({
          items: [{ priceId, quantity: 1 }],
          ...previewLocation,
        }),
      () =>
        previewDiagnosticPaddleTransaction({
          priceId,
          location,
        }),
    );
    const previewValidation = validatePaddleCheckoutPreviews(
      expectedQuote,
      { id: priceId, productId: tier.productId },
      pricingPreview,
      transactionPreview,
    );

    if (!previewValidation.valid) {
      if (previewValidation.reason === "displayed_price_changed") {
        return {
          error: "The displayed price changed. Refresh the pricing page before checking out.",
        };
      }
      return {
        error: "Checkout could not verify the displayed price. Please try again.",
      };
    }

    const { total: transactionTotal, currencyCode: previewCurrencyCode } =
      previewValidation.checkoutQuote;
    const totalForCheckout = minorAmountToDecimalString(
      transactionTotal,
      previewCurrencyCode,
    );
    if (!totalForCheckout) {
      return { error: "Checkout could not verify the displayed price. Please try again." };
    }

    const identitySignature = signPaddleCheckoutIdentity(user.id, userEmail);
    const transaction = await runPaddleCheckoutDiagnosticStage(
      "transaction_create",
      () =>
        paddle.transactions.create({
          items: [{ priceId, quantity: 1 }],
          currencyCode: previewCurrencyCode,
          customData: {
            userId: user.id,
            userEmail,
            identitySignature,
          },
        }),
      () =>
        createDiagnosticPaddleTransaction({
          priceId,
          currencyCode: previewCurrencyCode,
          userId: user.id,
          userEmail,
          identitySignature,
        }),
    );

    if (
      transaction.currencyCode !== previewCurrencyCode ||
      (transaction.details?.totals?.total != null &&
        transaction.details.totals.total !== transactionTotal)
    ) {
      return {
        error: "The checkout price could not be verified. Please refresh and try again.",
      };
    }

    return {
      transactionId: transaction.id,
      priceId,
      customerEmail: userEmail,
      countryCode,
      checkoutQuote: {
        currencyCode: previewCurrencyCode,
        total: totalForCheckout,
      },
    };
  } catch (error) {
    if (error instanceof ApiError) {
      if (process.env.PADDLE_API_DIAGNOSTICS !== "true") {
        console.error("Paddle checkout transaction failed:", error.code);
      }
      return { error: "Checkout could not be started. Please try again." };
    }
    console.error(
      "Paddle checkout transaction failed:",
      error instanceof Error ? error.name : "unknown_error",
    );
    return { error: "Checkout could not be started. Please try again." };
  }
}