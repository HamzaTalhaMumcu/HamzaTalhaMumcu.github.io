"use client";

import type { Paddle } from "@paddle/paddle-js";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  initializePaddleClient,
  subscribePaddleEvents,
} from "@/lib/paddle/client";
import { createPaddleCheckoutTransaction } from "@/lib/actions/paddle-checkout";
import {
  PLAN_BENEFITS,
  PLAN_LABELS,
  PLAN_ORDER,
  type BillingPeriod,
  type PaidPlanKey,
} from "@/lib/billing/plan-access";
import { paddleTiers } from "@/lib/billing/paddle-tiers";
import { usePlanUpgrade } from "@/components/billing/plan-upgrade-provider";
import {
  isPaddleOverlayDisplayMode,
  isSevenDayTrial,
} from "@/lib/billing/paddle-checkout-validation";

type Props = {
  clientToken: string;
  environment: string;
  countryCode?: string;
  customerEmail: string | null;
  isAuthenticated: boolean;
  hasActiveSubscription: boolean;
};

type PriceQuote = {
  formattedPrice: string;
  currencyCode: string;
  checkoutTotal: string;
};

export function PricingPage({
  clientToken,
  environment,
  countryCode,
  customerEmail,
  isAuthenticated,
  hasActiveSubscription,
}: Props) {
  const [paddle, setPaddle] = useState<Paddle | null>(null);
  const paddleRef = useRef<Paddle | null>(null);
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>("month");
  const [priceResult, setPriceResult] = useState<{
    period: BillingPeriod;
    prices: Record<string, PriceQuote>;
  } | null>(null);
  const [priceError, setPriceError] = useState<{
    period: BillingPeriod;
    message: string;
  } | null>(null);
  const [paddleError, setPaddleError] = useState("");
  const [checkoutError, setCheckoutError] = useState("");
  const [pendingPlan, setPendingPlan] = useState<PaidPlanKey | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const checkoutPendingRef = useRef(false);
  const checkoutQuoteRef = useRef<{
    priceId: string;
    currencyCode: string;
    total: string;
  } | null>(null);
  const { currentPlan, requestPlanUpgrade } = usePlanUpgrade();
  const tokenReady =
    environment === "production" && clientToken.startsWith("live_");

  const priceIds = useMemo(
    () => paddleTiers.map((tier) => tier.priceId[billingPeriod]),
    [billingPeriod],
  );
  const catalogReady = paddleTiers.every(
    (tier) =>
      Boolean(tier.productId) &&
      Boolean(tier.priceId[billingPeriod]) &&
      Boolean(tier.priceAmountUsd[billingPeriod]),
  );
  const prices =
    priceResult?.period === billingPeriod ? priceResult.prices : {};
  const currentPriceError =
    priceError?.period === billingPeriod ? priceError.message : "";

  useEffect(() => {
    if (!tokenReady) return;
    let active = true;
    initializePaddleClient({
      token: clientToken,
      environment,
    }).then((instance) => {
      if (active && instance) {
        paddleRef.current = instance;
        setPaddle(instance);
      } else if (active) {
        setPaddleError("Paddle Checkout could not be initialized.");
      }
    });
    return () => {
      active = false;
    };
  }, [clientToken, environment, tokenReady]);

  useEffect(() => subscribePaddleEvents((event) => {
    if (event.name === "checkout.loaded") {
      const displayMode = event.data?.settings.display_mode;
      if (!isPaddleOverlayDisplayMode(displayMode)) {
        paddleRef.current?.Checkout.close();
        checkoutQuoteRef.current = null;
        setCheckoutOpen(false);
        setCheckoutLoading(false);
        setCheckoutError("Paddle Checkout could not open in overlay mode. Please try again.");
        return;
      }
      setCheckoutLoading(false);
    }

    if (
      event.name === "checkout.error" ||
      event.name === "checkout.payment.error"
    ) {
      paddleRef.current?.Checkout.close();
      checkoutQuoteRef.current = null;
      setCheckoutOpen(false);
      setCheckoutLoading(false);
      setCheckoutError("Paddle Checkout is unavailable right now. Please try again later.");
      return;
    }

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
        setCheckoutOpen(false);
        setCheckoutLoading(false);
        setCheckoutError("The Paddle Checkout price changed. Refresh the page before trying again.");
        return;
      }
    }
    if (event.name === "checkout.closed") {
      checkoutQuoteRef.current = null;
      setCheckoutOpen(false);
      setCheckoutLoading(false);
    }
  }), []);

  useEffect(() => {
    if (!paddle || !catalogReady) return;
    let active = true;
    paddle
      .PricePreview({
        items: priceIds.map((priceId) => ({ priceId, quantity: 1 })),
        ...(countryCode ? { address: { countryCode } } : {}),
      })
      .then((preview) => {
        if (!active) return;
        if (preview.data.details.lineItems.length !== paddleTiers.length) {
          setPriceError({
            period: billingPeriod,
            message: "Paddle returned an incomplete price preview.",
          });
          return;
        }
        const result: Record<string, PriceQuote> = {};
        for (const tier of paddleTiers) {
          const priceId = tier.priceId[billingPeriod];
          const lineItem = preview.data.details.lineItems.find(
            (item) => item.price.id === priceId,
          );
          const valid =
            lineItem?.price.productId === tier.productId &&
            lineItem.price.unitPrice.currencyCode === "USD" &&
            lineItem.price.unitPrice.amount === tier.priceAmountUsd[billingPeriod] &&
            lineItem.price.billingCycle?.interval === billingPeriod &&
            lineItem.price.billingCycle.frequency === 1 &&
            isSevenDayTrial(lineItem.price.trialPeriod);
          if (!valid || !lineItem) {
            setPriceError({
              period: billingPeriod,
              message:
                "The Paddle catalog does not match the selected plans, billing period, and 7-day trial.",
            });
            return;
          }
          result[priceId] = {
            formattedPrice: lineItem.formattedUnitTotals.total,
            currencyCode: preview.data.currencyCode,
            checkoutTotal: lineItem.totals.total,
          };
        }
        setPriceResult({ period: billingPeriod, prices: result });
        setPriceError(null);
      })
      .catch((error: unknown) => {
        if (active) {
          console.error(
            "Paddle price preview failed:",
            error instanceof Error ? error.name : "unknown_error",
          );
          setPriceError({
            period: billingPeriod,
            message: "Paddle could not load localized plan prices.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [billingPeriod, catalogReady, countryCode, paddle, priceIds]);

  async function subscribe(plan: PaidPlanKey) {
    const tier = paddleTiers.find((candidate) => candidate.key === plan);
    if (!tier) return;
    if (hasActiveSubscription) {
      if (PLAN_ORDER.indexOf(plan) > PLAN_ORDER.indexOf(currentPlan)) {
        requestPlanUpgrade(plan);
      } else {
        setCheckoutError(
          plan === currentPlan
            ? "This is your current plan. Manage your subscription from your profile."
            : "Choose a plan above your current subscription to upgrade.",
        );
      }
      return;
    }
    if (!isAuthenticated) {
      setCheckoutError("Sign in or create an account before subscribing.");
      return;
    }
    const priceId = tier.priceId[billingPeriod];
    const quote = prices[priceId];
    if (!paddle || !quote || checkoutPendingRef.current || checkoutOpen) return;
    checkoutPendingRef.current = true;
    setPendingPlan(plan);
    setCheckoutError("");
    try {
      const result = await createPaddleCheckoutTransaction(
        plan,
        billingPeriod,
        { currencyCode: quote.currencyCode, total: quote.checkoutTotal },
      );
      if (
        !result.transactionId ||
        !result.checkoutQuote ||
        !result.priceId ||
        !result.customerEmail
      ) {
        setCheckoutError(result.error ?? "Checkout could not be started.");
        return;
      }
      const checkoutEmail = result.customerEmail || customerEmail;
      if (!checkoutEmail) {
        setCheckoutError("Sign in with an email address before subscribing.");
        return;
      }
      checkoutQuoteRef.current = {
        priceId: result.priceId,
        ...result.checkoutQuote,
      };
      setCheckoutOpen(true);
      setCheckoutLoading(true);
      paddle.Checkout.open({
        transactionId: result.transactionId,
        customer: {
          email: checkoutEmail,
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
    } catch (error) {
      console.error(
        "Paddle checkout open failed:",
        error instanceof Error ? error.name : "unknown_error",
      );
      checkoutQuoteRef.current = null;
      setCheckoutOpen(false);
      setCheckoutLoading(false);
      setCheckoutError("Checkout could not be started. Please try again.");
    } finally {
      checkoutPendingRef.current = false;
      setPendingPlan(null);
    }
  }

  return (
    <main className="pitlo-pricing pitlo-app-page mx-auto min-h-screen max-w-7xl px-5 py-12 sm:px-6 sm:py-16">
      <header className="border-b border-[#c9c7bd] pb-8">
        <p className="pitlo-kicker">Plans &amp; billing</p>
        <h1 className="pitlo-display mt-3 max-w-3xl text-4xl leading-tight sm:text-5xl">
          Plans for your advertising workflow.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-[#5f625a]">
          Start free, then upgrade when your workflow needs more room. Paddle previews localized prices and confirms the 7-day trial before checkout.
        </p>
        <div className="mt-6 grid max-w-sm grid-cols-2 border border-[#c9c7bd] bg-[#f2f0e8] p-1">
          {(["month", "year"] as const).map((period) => (
            <button
              key={period}
              type="button"
              disabled={checkoutOpen}
              onClick={() => setBillingPeriod(period)}
              aria-pressed={billingPeriod === period}
              className={`rounded-lg px-4 py-2.5 text-sm font-semibold ${
                billingPeriod === period
                  ? "bg-[var(--pitlo-ink)] text-white"
                  : "text-[#5f625a]"
              } disabled:cursor-not-allowed disabled:opacity-60`}
            >
              {period === "month" ? "Monthly" : "Yearly"}
            </button>
          ))}
        </div>
      </header>

      {(!tokenReady || !catalogReady || currentPriceError || paddleError) && (
        <p role="status" className="mt-6 rounded-xl border border-[var(--pitlo-line)] bg-white px-4 py-3 text-center text-sm text-[var(--pitlo-muted)]">
          Paid plans are temporarily unavailable while the Paddle catalog and checkout are configured. The Free plan remains available.
        </p>
      )}
      {currentPriceError && <p role="alert" className="mt-3 text-center text-sm text-[var(--pitlo-error-ink)]">{currentPriceError}</p>}
      {paddleError && <p role="alert" className="mt-3 text-center text-sm text-[var(--pitlo-error-ink)]">{paddleError}</p>}
      {checkoutError && (
        <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center text-sm text-red-700">
          {checkoutError}
        </p>
      )}
      {checkoutLoading && (
        <p role="status" className="mt-3 text-center text-sm text-[var(--pitlo-muted)]">
          Opening secure Paddle Checkout…
        </p>
      )}

      <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="flex flex-col rounded-[1.75rem] border border-[var(--pitlo-line)] bg-white p-6 shadow-sm">
          <h2 className="text-2xl font-semibold">Free</h2>
          <p className="mt-2 min-h-12 text-sm leading-6 text-[var(--pitlo-muted)]">Explore PITLO and start creating product-led advertising.</p>
          <div className="mt-6 min-h-16">
            <p className="text-4xl font-semibold tracking-tight">$0</p>
            <p className="mt-1 text-sm text-[var(--pitlo-muted)]">forever · no payment information</p>
          </div>
          <ul className="mt-6 flex-1 space-y-3 border-t border-[#edf0ec] pt-5 text-sm text-[var(--pitlo-ink)]">
            {PLAN_BENEFITS.free.map((benefit) => <li key={benefit}>✓ {benefit}</li>)}
          </ul>
          <Link href={isAuthenticated ? "/dashboard" : "/signup"} className="mt-7 block w-full rounded-xl border border-[var(--pitlo-stone)] px-4 py-3.5 text-center text-sm font-semibold text-[var(--pitlo-ink)] hover:border-[var(--pitlo-clay-ink)]">
            {isAuthenticated ? "Go to dashboard" : "Start free"}
          </Link>
        </article>
        {paddleTiers.map((tier, index) => {
          const priceId = tier.priceId[billingPeriod];
          const quote = prices[priceId];
          const isCurrent =
            hasActiveSubscription && currentPlan === tier.key;
          const isBelowCurrent =
            hasActiveSubscription &&
            PLAN_ORDER.indexOf(tier.key) < PLAN_ORDER.indexOf(currentPlan);
          return (
            <article key={tier.key} className={`flex flex-col rounded-[1.75rem] border p-6 shadow-sm ${index === 1 ? "border-[var(--pitlo-clay-ink)] bg-[var(--pitlo-paper)]" : "border-[var(--pitlo-line)] bg-white"}`}>
              {index === 1 && <p className="mb-4 self-start rounded-full bg-[var(--pitlo-warm)] px-3 py-1 text-xs font-semibold text-[var(--pitlo-clay-ink)]">Most popular</p>}
              <h2 className="text-2xl font-semibold">{PLAN_LABELS[tier.key]}</h2>
              <p className="mt-2 min-h-12 text-sm leading-6 text-[var(--pitlo-muted)]">{tier.description}</p>
              <div className="mt-6 min-h-16">
                <p className="text-4xl font-semibold tracking-tight">
                  {quote?.formattedPrice ?? "Price unavailable"}
                </p>
                <p className="mt-1 text-sm text-[var(--pitlo-muted)]">per {billingPeriod === "month" ? "month" : "year"}</p>
                <p className="mt-1 text-xs font-medium text-[var(--pitlo-olive-ink)]">
                  {quote ? "7-day free trial" : "Trial terms pending Paddle verification"}
                </p>
              </div>
              <ul className="mt-6 flex-1 space-y-3 border-t border-[#edf0ec] pt-5 text-sm text-[var(--pitlo-ink)]">
                {PLAN_BENEFITS[tier.key].map((benefit) => <li key={benefit}>✓ {benefit}</li>)}
              </ul>
              <button
                type="button"
                disabled={
                  (!hasActiveSubscription && (!paddle || !quote)) ||
                  pendingPlan === tier.key ||
                  checkoutOpen ||
                  isCurrent ||
                  isBelowCurrent
                }
                onClick={() => void subscribe(tier.key)}
                className="mt-7 w-full rounded-xl bg-[var(--pitlo-ink)] px-4 py-3.5 text-sm font-semibold text-white hover:bg-[#2b3d32] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pendingPlan === tier.key
                  ? "Starting checkout…"
                  : isCurrent
                    ? "Current plan"
                    : isBelowCurrent
                      ? "Below current plan"
                      : hasActiveSubscription
                        ? "Upgrade plan"
                        : "Subscribe"}
              </button>
            </article>
          );
        })}
      </section>

      <p className="mx-auto mt-8 max-w-3xl text-center text-sm leading-6 text-[var(--pitlo-muted)]">
        Paid subscriptions renew according to the selected billing period unless cancelled. Paddle displays applicable taxes and confirms the amount and billing date before payment.{" "}
        <Link href="/terms" className="font-medium underline">Terms of Service</Link>{" "}
        and <Link href="/refunds" className="font-medium underline">Refund Policy</Link>.
      </p>
      {!isAuthenticated && (
        <p className="mt-3 text-center text-sm text-[var(--pitlo-muted)]">
          <Link href="/login?next=%2Fpricing" className="font-semibold underline">Sign in</Link> before subscribing.
        </p>
      )}
    </main>
  );
}
