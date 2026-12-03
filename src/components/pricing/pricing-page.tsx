"use client";

import {
  initializePaddle,
  type Paddle,
  type PaddleEventData,
} from "@paddle/paddle-js";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { paddleTiers, type Tier } from "@/lib/billing/paddle-tiers";
import { createPaddleCheckoutTransaction } from "@/lib/actions/paddle-checkout";

interface PricingPageProps {
  clientToken: string;
  environment: "production";
  countryCode?: string;
}

export function PricingPage({
  clientToken,
  environment,
  countryCode,
}: PricingPageProps) {
  const [paddle, setPaddle] = useState<Paddle | null>(null);
  const paddleRef = useRef<Paddle | null>(null);
  const checkoutQuoteRef = useRef<{
    priceId: string;
    currencyCode: string;
    total: string;
  } | null>(null);
  const [previewResult, setPreviewResult] = useState<{
    key: string;
    totals: Record<string, string>;
    rawTotals: Record<string, string>;
    currencyCode: string;
    matchesTargetPrices: boolean;
  } | null>(null);
  const [priceErrorKey, setPriceErrorKey] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState("");
  const pricePreviewKey = `${environment}:${countryCode ?? ""}`;
  const formattedTotals =
    previewResult?.key === pricePreviewKey ? previewResult.totals : {};
  const priceError = priceErrorKey === pricePreviewKey;
  const previewMatchesTargetPrices =
    previewResult?.key === pricePreviewKey &&
    previewResult.matchesTargetPrices &&
    !priceError;
  const previewQuote =
    previewResult?.key === pricePreviewKey ? previewResult : null;
  const catalogReady = paddleTiers.every(
    (tier) => Boolean(tier.productId && tier.priceId),
  );

  useEffect(() => {
    initializePaddle({
      token: clientToken,
      environment,
      eventCallback: (event: PaddleEventData) => {
        const quote = checkoutQuoteRef.current;
        if (event.data && quote) {
          const item = event.data.items[0];
          const matchesQuote =
            event.data.currency_code === quote.currencyCode &&
            String(event.data.totals.total) === quote.total &&
            event.data.items.length === 1 &&
            item?.price_id === quote.priceId &&
            item.quantity === 1;

          if (!matchesQuote) {
            paddleRef.current?.Checkout.close();
            checkoutQuoteRef.current = null;
            setCheckoutError(
              "The checkout price changed. Close checkout and refresh the pricing page before trying again.",
            );
            return;
          }
        }

        if (event.name === "checkout.closed") {
          checkoutQuoteRef.current = null;
        }
      },
    }).then((instance) => {
      if (instance) {
        paddleRef.current = instance;
        setPaddle(instance);
      }
    });
  }, [clientToken, environment]);

  useEffect(() => {
    if (!paddle || !catalogReady) return;

    let cancelled = false;
    const priceIds = paddleTiers.map((tier) => tier.priceId);

    paddle
      .PricePreview({
        items: priceIds.map((priceId) => ({ priceId, quantity: 1 })),
        ...(countryCode
          ? { address: { countryCode } }
          : {}),
      })
      .then((preview) => {
        if (cancelled) return;

        const totals: Record<string, string> = {};
        const rawTotals: Record<string, string> = {};
        preview.data.details.lineItems.forEach((lineItem) => {
          if (lineItem.price.id) {
            totals[lineItem.price.id] = lineItem.formattedTotals.total;
            rawTotals[lineItem.price.id] = lineItem.totals.total;
          }
        });
        const matchesTargetPrices = paddleTiers.every((tier) => {
          const item = preview.data.details.lineItems.find(
            (lineItem) =>             lineItem.price.id === tier.priceId,
          );
          return (
            item !== undefined &&
            item.price.billingCycle?.interval === "month" &&
            item.price.billingCycle.frequency === 1 &&
            item.price.trialPeriod === null &&
            item.price.unitPrice.currencyCode === "USD" &&
            item.price.unitPrice.amount === tier.monthlyPriceAmountUsd
          );
        });
        setPreviewResult({
          key: pricePreviewKey,
          totals,
          rawTotals,
          currencyCode: preview.data.currencyCode,
          matchesTargetPrices,
        });
        setPriceErrorKey(null);
      })
      .catch(() => {
        if (!cancelled) setPriceErrorKey(pricePreviewKey);
      });

    return () => {
      cancelled = true;
    };
  }, [paddle, countryCode, catalogReady, pricePreviewKey]);

  const subscribe = async (tier: Tier) => {
    if (!paddle || !previewQuote) return;

    setCheckoutError("");
    const priceId = tier.priceId;
    const expectedTotal = previewQuote.rawTotals[priceId];
    if (!expectedTotal) {
      setCheckoutError("The displayed price could not be verified. Please refresh and try again.");
      return;
    }
    const result = await createPaddleCheckoutTransaction(tier.key, "month", {
      currencyCode: previewQuote.currencyCode,
      total: expectedTotal,
    });
    const transactionId = result.transactionId;
    if (
      !transactionId ||
      !result.checkoutQuote ||
      !result.priceId ||
      !result.customerEmail
    ) {
      setCheckoutError(result.error ?? "Checkout could not be started. Please try again.");
      return;
    }

    try {
      checkoutQuoteRef.current = {
        priceId: result.priceId,
        ...result.checkoutQuote,
      };
      paddle.Checkout.open({
        transactionId,
        customer: {
          email: result.customerEmail,
          ...(result.countryCode
            ? { address: { countryCode: result.countryCode } }
            : {}),
        },
        settings: {
          displayMode: "overlay",
          variant: "one-page",
          successUrl: `${window.location.origin}/welcome`,
        },
      });
    } catch {
      checkoutQuoteRef.current = null;
      setCheckoutError("Checkout could not be opened. Please try again.");
    }
  };

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-5 py-12 sm:px-6 sm:py-16">
      <header className="text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#e45b35]">
          Simple pricing
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
          Plans for your advertising workflow.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg leading-8 text-[#647068]">
          Compare monthly plans with clear usage limits. The price shown is
          localized by Paddle and confirmed in checkout before you subscribe.
        </p>
        <p className="mt-3 text-sm font-medium text-[#647068]">
          Billed monthly · Cancel future renewals from your account
        </p>
      </header>

      {(!catalogReady || priceError || !previewMatchesTargetPrices) && (
        <p role="status" className="mt-6 rounded-xl border border-[#e4e7e2] bg-white px-4 py-3 text-center text-sm text-[#647068]">
          Checkout is temporarily unavailable while the Paddle catalog is
          configured for these monthly prices and terms.
        </p>
      )}
      {checkoutError && (
        <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center text-sm text-red-700">
          {checkoutError}
        </p>
      )}

      <section className="mt-10 grid gap-5 lg:grid-cols-3">
        {paddleTiers.map((tier, index) => {
          const priceId = tier.priceId;
          const formattedTotal = formattedTotals[priceId];
          const displayedPrice = previewMatchesTargetPrices
            ? formattedTotal
            : null;

          return (
            <article
              key={tier.name}
              className={`flex flex-col rounded-[1.75rem] border p-6 shadow-sm ${
                index === 1
                  ? "border-[#e45b35] bg-[#fffaf7]"
                  : "border-[#e4e7e2] bg-white"
              }`}
            >
              {index === 1 && (
                <p className="mb-4 self-start rounded-full bg-[#f0e5d8] px-3 py-1 text-xs font-semibold text-[#a14a36]">
                  Most popular
                </p>
              )}
              <h2 className="text-2xl font-semibold">{tier.name}</h2>
              <p className="mt-2 min-h-12 text-sm leading-6 text-[#647068]">
                {tier.description}
              </p>
              <div className="mt-6 min-h-16">
                {displayedPrice ? (
                  <p className="text-4xl font-semibold tracking-tight">
                    {displayedPrice}
                  </p>
                ) : (
                  <p className="text-lg text-[#8b968d]">
                    {catalogReady && !priceError && !previewResult
                      ? "Loading price…"
                      : "Price unavailable"}
                  </p>
                )}
                <p className="mt-1 text-sm text-[#647068]">per month</p>
              </div>
              <ul className="mt-6 flex-1 space-y-3 border-t border-[#edf0ec] pt-5 text-sm text-[#334038]">
                {tier.features.map((feature) => (
                  <li key={feature}>✓ {feature}</li>
                ))}
              </ul>
              <button
                type="button"
                disabled={
                  !paddle ||
                  !tier.productId ||
                  !priceId ||
                  !previewMatchesTargetPrices ||
                  !formattedTotal
                }
                onClick={() => void subscribe(tier)}
                className="mt-7 w-full rounded-xl bg-[#17201b] px-4 py-3.5 text-sm font-semibold text-white hover:bg-[#2b3d32] disabled:cursor-wait disabled:opacity-60"
              >
                Subscribe
              </button>
            </article>
          );
        })}
      </section>
      <p className="mx-auto mt-8 max-w-3xl text-center text-sm leading-6 text-[#647068]">
        Subscriptions renew monthly unless cancelled. Any applicable taxes,
        and the next charge date are shown by Paddle before payment.{" "}
        <Link href="/terms" className="font-medium underline">Terms of Service</Link>{" "}
        and <Link href="/refunds" className="font-medium underline">Refund Policy</Link>.
      </p>
      {checkoutError && checkoutError.includes("Sign in") && (
        <p className="mt-3 text-center text-sm text-[#647068]">
          <Link href="/login?next=%2Fpricing" className="font-semibold underline">
            Sign in
          </Link>{" "}
          to subscribe.
        </p>
      )}
    </main>
  );
}
