"use client";

import {
  initializePaddle,
  type Paddle,
  type PaddleEventData,
} from "@paddle/paddle-js";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  availableUpgradePlans,
  FEATURE_MINIMUM_PLAN,
  hasPlanFeature,
  PLAN_BENEFITS,
  PLAN_LABELS,
  PLAN_ORDER,
  type BillingPeriod,
  type FeatureKey,
  type PaidPlanKey,
  type PlanKey,
} from "@/lib/billing/plan-access";
import { paddleTiers } from "@/lib/billing/paddle-tiers";
import {
  confirmPaddleSubscriptionUpgrade,
  previewPaddleSubscriptionUpgrade,
} from "@/lib/actions/paddle-plan-upgrade";
import { createPaddleCheckoutTransaction } from "@/lib/actions/paddle-checkout";
import { minorAmountToDecimalString } from "@/lib/billing/paddle-checkout-validation";

type PreviewPrice = {
  key: string;
  formattedPrice: string;
  checkoutQuote: { currencyCode: string; total: string };
};

type UpgradeContextValue = {
  currentPlan: PlanKey;
  canUseFeature: (feature: FeatureKey) => boolean;
  requestUpgrade: (feature: FeatureKey, requiredPlan?: PaidPlanKey) => void;
  requestPlanUpgrade: (targetPlan: PaidPlanKey) => void;
};

type PlanUpgradeProviderProps = {
  children: ReactNode;
  currentPlan: PlanKey;
  customerEmail: string | null;
  hasActiveSubscription: boolean;
  environment: string;
  clientToken: string;
  countryCode?: string;
};

const UpgradeContext = createContext<UpgradeContextValue | null>(null);

const FEATURE_LABELS: Record<FeatureKey, string> = {
  planUpgrade: "plan upgrade",
  productAnalysis: "Product URL analysis",
  basicBrandBrain: "Basic Brand Brain",
  fullBrandBrain: "Full Brand Brain",
  basicStrategy: "Basic advertising strategy",
  fullStrategy: "Full advertising strategy",
  basicHooks: "Basic hooks and ad copy",
  variationBalanced: "Balanced creative style",
  variationDirectResponse: "Direct response creative style",
  variationEducational: "Educational creative style",
  variationContrarian: "Contrarian creative style",
  basicPsychologicalAngles: "Basic psychological angles",
  advancedPsychologicalAngles: "Advanced psychological angles",
  analysisHistory: "Analysis history",
  campaignBuilder: "Campaign builder",
  competitorAnalysis: "Competitor URL analysis",
  additionalHookGeneration: "Additional hook generation",
  visualBriefs: "Visual briefs",
  ugcScripts: "UGC and video scripts",
  exports: "CSV and PDF exports",
  advancedCapabilities: "Advanced plan capabilities",
  projectCreation: "Additional project capacity",
};

function isSevenDayTrial(value: unknown) {
  return Boolean(
    value &&
      typeof value === "object" &&
      "interval" in value &&
      value.interval === "day" &&
      "frequency" in value &&
      value.frequency === 7,
  );
}

function formatProration(amount: string, currencyCode: string) {
  const decimal = minorAmountToDecimalString(amount, currencyCode);
  if (!decimal) return `${currencyCode} amount unavailable`;
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency: currencyCode,
    }).format(Number(decimal));
  } catch {
    return `${currencyCode} ${decimal}`;
  }
}

export function usePlanUpgrade() {
  const context = useContext(UpgradeContext);
  if (!context) {
    throw new Error("Plan upgrade controls must be inside PlanUpgradeProvider.");
  }
  return context;
}

export function FeatureUpgradeButton({
  feature,
  children,
  className,
  onClick,
  disabled,
  type = "button",
  name,
  value,
  targetPlan,
}: {
  feature: FeatureKey;
  children: ReactNode;
  className: string;
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  type?: "button" | "submit";
  name?: string;
  value?: string;
  targetPlan?: PaidPlanKey;
}) {
  const { currentPlan, canUseFeature, requestUpgrade } = usePlanUpgrade();
  const requiresUpgrade = targetPlan
    ? PLAN_ORDER.indexOf(currentPlan) < PLAN_ORDER.indexOf(targetPlan)
    : !canUseFeature(feature);
  return (
    <button
      type={type}
      disabled={Boolean(disabled && !requiresUpgrade)}
      name={name}
      value={value}
      onClick={(event) => {
        if (requiresUpgrade) {
          if (type === "submit") event.preventDefault();
          requestUpgrade(feature, targetPlan);
          return;
        }
        onClick?.(event);
      }}
      className={className}
    >
      {children}
    </button>
  );
}

export function PlanUpgradeProvider({
  children,
  currentPlan,
  customerEmail,
  hasActiveSubscription,
  environment,
  clientToken,
  countryCode,
}: PlanUpgradeProviderProps) {
  const [feature, setFeature] = useState<FeatureKey | null>(null);
  const [targetPlan, setTargetPlan] = useState<PaidPlanKey | null>(null);
  const [requiredPlan, setRequiredPlan] = useState<PlanKey>("starter");
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>("month");
  const [paddle, setPaddle] = useState<Paddle | null>(null);
  const [paddleError, setPaddleError] = useState("");
  const [price, setPrice] = useState<PreviewPrice | null>(null);
  const [priceError, setPriceError] = useState<{ key: string; message: string } | null>(null);
  const [pending, setPending] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [reviewSummary, setReviewSummary] = useState<{
    action: "charge" | "credit";
    amount: string;
    currencyCode: string;
  } | null>(null);
  const checkoutQuoteRef = useRef<{
    priceId: string;
    currencyCode: string;
    total: string;
  } | null>(null);
  const paddleRef = useRef<Paddle | null>(null);
  const pendingRef = useRef(false);
  const allowedTargets = useMemo(
    () => availableUpgradePlans(currentPlan),
    [currentPlan],
  );
  const minimumPlan = feature ? requiredPlan : null;
  const featureLabel = feature ? FEATURE_LABELS[feature] : "";
  const selectedPriceKey = targetPlan ? `${targetPlan}:${billingPeriod}` : "";
  const selectedPrice = price?.key === selectedPriceKey ? price : null;
  const selectedPriceError =
    priceError?.key === selectedPriceKey ? priceError.message : "";
  const selectedTier = paddleTiers.find((candidate) => candidate.key === targetPlan);
  const selectedPriceId = selectedTier?.priceId[billingPeriod];
  const selectedPriceConfigurationMissing =
    !selectedTier?.productId || !selectedPriceId;
  const eligibleTargets = minimumPlan
    ? allowedTargets.filter(
        (plan) =>
          PLAN_ORDER.indexOf(plan) >= PLAN_ORDER.indexOf(minimumPlan),
      )
    : allowedTargets;
  const canInitialize =
    environment === "production" && clientToken.startsWith("live_");

  const canUse = useCallback(
    (requestedFeature: FeatureKey) =>
      hasPlanFeature(currentPlan, requestedFeature),
    [currentPlan],
  );

  const openUpgrade = useCallback((
    requestedFeature: FeatureKey,
    target: PaidPlanKey,
    required: PlanKey,
  ) => {
    setFeature(requestedFeature);
    setTargetPlan(target);
    setRequiredPlan(required);
    setBillingPeriod("month");
    setReviewSummary(null);
    setCheckoutError("");
    setPaddleError("");
    setPriceError(null);
  }, []);

  const requestUpgrade = useCallback(
    (requestedFeature: FeatureKey, requiredPlanOverride?: PaidPlanKey) => {
      const requiredPlan = requiredPlanOverride ?? FEATURE_MINIMUM_PLAN[requestedFeature];
      if (
        requiredPlanOverride
          ? PLAN_ORDER.indexOf(currentPlan) >= PLAN_ORDER.indexOf(requiredPlan)
          : hasPlanFeature(currentPlan, requestedFeature)
      ) return;
      const firstEligibleTarget = allowedTargets.find(
        (plan) =>
          PLAN_ORDER.indexOf(plan) >= PLAN_ORDER.indexOf(requiredPlan),
      );
      if (!firstEligibleTarget) return;
      openUpgrade(requestedFeature, firstEligibleTarget, requiredPlan);
    },
    [allowedTargets, currentPlan, openUpgrade],
  );

  const requestPlanUpgrade = useCallback(
    (target: PaidPlanKey) => {
      if (!allowedTargets.includes(target)) return;
      openUpgrade("planUpgrade", target, "starter");
    },
    [allowedTargets, openUpgrade],
  );

  useEffect(() => {
    if (!feature || !canInitialize || paddle) return;
    let active = true;
    initializePaddle({
      token: clientToken,
      environment: "production",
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
            setCheckoutOpen(false);
            setCheckoutError(
              "The checkout price changed. Close checkout and review the plan price again.",
            );
            checkoutQuoteRef.current = null;
          }
        }
        if (event.name === "checkout.closed") {
          checkoutQuoteRef.current = null;
          setCheckoutOpen(false);
        }
      },
    })
      .then((instance) => {
        if (active && instance) {
          paddleRef.current = instance;
          setPaddle(instance);
        }
        else if (active) setPaddleError("Paddle Checkout could not be initialized.");
      })
      .catch(() => {
        if (active) setPaddleError("Paddle Checkout could not be initialized.");
      });
    return () => {
      active = false;
    };
  }, [canInitialize, clientToken, feature, paddle]);

  useEffect(() => {
    if (!feature || !targetPlan || !paddle) return;
    const tier = paddleTiers.find((candidate) => candidate.key === targetPlan);
    const priceId = tier?.priceId[billingPeriod];
    if (!tier?.productId || !priceId) return;

    let active = true;
    paddle
      .PricePreview({
        items: [{ priceId, quantity: 1 }],
        ...(countryCode ? { address: { countryCode } } : {}),
      })
      .then((preview) => {
        const item = preview.data.details.lineItems[0];
        const correctTerms =
          preview.data.details.lineItems.length === 1 &&
          item?.price.id === priceId &&
          item.price.productId === tier.productId &&
          item.price.unitPrice.currencyCode === "USD" &&
          item.price.unitPrice.amount === tier.priceAmountUsd[billingPeriod] &&
          item.price.billingCycle?.interval === billingPeriod &&
          item.price.billingCycle.frequency === 1 &&
          isSevenDayTrial(item.price.trialPeriod);
        if (!correctTerms) {
          if (active) {
            setPriceError({
              key: `${targetPlan}:${billingPeriod}`,
              message:
                "This Paddle price does not match the selected plan, billing period, and 7-day trial.",
            });
          }
          return;
        }
        if (!active || !item) return;
        setPrice({
          key: `${targetPlan}:${billingPeriod}`,
          formattedPrice: item.formattedUnitTotals.total,
          checkoutQuote: {
            currencyCode: preview.data.currencyCode,
            total: item.totals.total,
          },
        });
        setPriceError(null);
      })
      .catch(() => {
        if (active) {
          setPriceError({
            key: `${targetPlan}:${billingPeriod}`,
            message: "Paddle could not load this localized price.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [billingPeriod, countryCode, feature, paddle, targetPlan]);

  useEffect(() => {
    if (!feature) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFeature(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [feature]);

  const dismiss = () => {
    setFeature(null);
    setTargetPlan(null);
    setReviewSummary(null);
    setCheckoutError("");
    checkoutQuoteRef.current = null;
    setCheckoutOpen(false);
  };

  async function beginUpgrade() {
    if (!targetPlan || !selectedPrice || pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setCheckoutError("");
    try {
      if (hasActiveSubscription) {
        const result = await previewPaddleSubscriptionUpgrade(
          targetPlan,
          billingPeriod,
        );
        if (!("success" in result) || !result.success || !result.summary) {
          setCheckoutError(result.error ?? "Could not preview this plan change.");
          return;
        }
        setReviewSummary(result.summary);
        return;
      }

      if (!paddle) {
        setCheckoutError("Paddle Checkout is not available right now.");
        return;
      }
      const result = await createPaddleCheckoutTransaction(
        targetPlan,
        billingPeriod,
        selectedPrice.checkoutQuote,
      );
      const checkoutEmail = result.customerEmail || customerEmail;
      if (
        !result.transactionId ||
        !result.checkoutQuote ||
        !result.priceId ||
        !checkoutEmail
      ) {
        setCheckoutError(result.error ?? "Checkout could not be started.");
        return;
      }
      checkoutQuoteRef.current = {
        priceId: result.priceId,
        ...result.checkoutQuote,
      };
      try {
        paddle.Checkout.open({
          transactionId: result.transactionId,
          customer: {
            email: checkoutEmail,
            ...(countryCode ? { address: { countryCode } } : {}),
          },
          settings: {
            displayMode: "overlay",
            variant: "one-page",
            successUrl: `${window.location.origin}/welcome`,
          },
        });
        setCheckoutOpen(true);
      } catch {
        checkoutQuoteRef.current = null;
        setCheckoutOpen(false);
        setCheckoutError("Paddle Checkout could not be opened.");
      }
    } catch {
      setCheckoutError("Could not start the plan upgrade. Please try again.");
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  async function confirmUpgrade() {
    if (!targetPlan || !reviewSummary || pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setCheckoutError("");
    try {
      const result = await confirmPaddleSubscriptionUpgrade(
        targetPlan,
        billingPeriod,
        reviewSummary,
      );
      if (!("success" in result) || !result.success) {
        setCheckoutError(result.error ?? "Could not update your subscription.");
        setReviewSummary(null);
        return;
      }
      window.location.reload();
    } catch {
      setCheckoutError("Could not update your subscription. Please try again.");
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  const contextValue = useMemo(
    () => ({
      currentPlan,
      canUseFeature: canUse,
      requestUpgrade,
      requestPlanUpgrade,
    }),
    [canUse, currentPlan, requestPlanUpgrade, requestUpgrade],
  );

  return (
    <UpgradeContext.Provider value={contextValue}>
      {children}
      {feature && (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center bg-[#17201b]/60 p-0 backdrop-blur-sm sm:items-center sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) dismiss();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="plan-upgrade-title"
            className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-[#f7f7f5] p-5 shadow-2xl sm:rounded-3xl sm:p-8"
          >
            <header className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#e45b35]">
                  PITLO plans
                </p>
                <h2
                  id="plan-upgrade-title"
                  className="mt-2 text-2xl font-semibold sm:text-3xl"
                >
                  {feature === "planUpgrade"
                    ? "Choose your plan"
                    : `Unlock ${featureLabel}`}
                </h2>
                <p className="mt-2 text-sm leading-6 text-[#647068]">
                  {PLAN_LABELS[minimumPlan ?? "starter"]} or higher is required.
                  Choose the plan that fits your workflow.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close upgrade dialog"
                onClick={dismiss}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#d8ddd7] bg-white text-xl text-[#334038] hover:border-[#e45b35]"
              >
                ×
              </button>
            </header>

            <div className="mt-6 grid gap-5 lg:grid-cols-[1.05fr_.95fr]">
              <section className="rounded-2xl bg-white p-4 sm:p-5">
                <h3 className="font-semibold">Plan comparison</h3>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[22rem] text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#e4e7e2] text-xs text-[#8b968d]">
                        <th className="py-2 pr-3 font-medium">Included benefit</th>
                        <th className="px-2 py-2 text-center font-medium">
                          {PLAN_LABELS[currentPlan]}
                        </th>
                        <th className="px-2 py-2 text-center font-medium">
                          {targetPlan ? PLAN_LABELS[targetPlan] : "Upgrade"}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {targetPlan &&
                        PLAN_BENEFITS[targetPlan].map((benefit) => (
                          <tr key={benefit} className="border-b border-[#edf0ec] last:border-0">
                            <td className="py-2.5 pr-3 text-[#334038]">{benefit}</td>
                            <td className="px-2 py-2.5 text-center text-[#8b968d]">
                              {PLAN_BENEFITS[currentPlan].includes(benefit) ? "✓" : "—"}
                            </td>
                            <td className="px-2 py-2.5 text-center font-semibold text-[#327044]">✓</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="rounded-2xl bg-white p-4 sm:p-5">
                <h3 className="font-semibold">Choose your upgrade</h3>
                <label className="mt-4 block text-sm font-medium text-[#334038]">
                  Plan
                  <select
                    value={targetPlan ?? ""}
                    onChange={(event) => {
                      setTargetPlan(event.target.value as PaidPlanKey);
                      setReviewSummary(null);
                      setCheckoutError("");
                    }}
                    className="mt-2 w-full rounded-xl border border-[#d8ddd7] bg-white px-3 py-3"
                  >
                    {eligibleTargets.map((plan) => (
                      <option key={plan} value={plan}>
                        {PLAN_LABELS[plan]}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="mt-4 grid grid-cols-2 rounded-xl bg-[#f1f1ec] p-1">
                  {(["month", "year"] as const).map((period) => (
                    <button
                      key={period}
                      type="button"
                      onClick={() => {
                        setBillingPeriod(period);
                        setReviewSummary(null);
                      }}
                      aria-pressed={billingPeriod === period}
                      className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${
                        billingPeriod === period
                          ? "bg-white text-[#17201b] shadow-sm"
                          : "text-[#647068]"
                      }`}
                    >
                      {period === "month" ? "Monthly" : "Yearly"}
                    </button>
                  ))}
                </div>
                <div className="mt-5 min-h-20">
                  <p className="text-3xl font-semibold tracking-tight">
                    {selectedPrice?.formattedPrice ??
                      (selectedPriceConfigurationMissing || selectedPriceError
                        ? "Price unavailable"
                        : "Loading price…")}
                  </p>
                  <p className="mt-1 text-sm text-[#647068]">
                    per {billingPeriod === "month" ? "month" : "year"}
                    {hasActiveSubscription
                      ? " · Paddle will apply the reviewed plan-change amount"
                      : selectedPrice
                        ? " · 7-day free trial"
                        : " · trial terms pending Paddle verification"}
                  </p>
                </div>
                {hasActiveSubscription && reviewSummary && (
                  <p className="mt-2 rounded-xl bg-[#fff4ed] p-3 text-sm text-[#8f4a31]">
                    {reviewSummary.action === "charge" ? "Prorated charge" : "Prorated credit"}{" "}
                    today: {formatProration(reviewSummary.amount, reviewSummary.currencyCode)}.
                    Confirm to apply this change through Paddle.
                  </p>
                )}
                {!canInitialize && (
                  <p role="status" className="mt-3 rounded-xl bg-[#fff4ed] p-3 text-sm text-[#8f4a31]">
                    Paddle checkout is temporarily unavailable while billing is configured.
                  </p>
                )}
                {paddleError && <p role="alert" className="mt-3 text-sm text-[#b44325]">{paddleError}</p>}
                {selectedPriceConfigurationMissing && (
                  <p role="status" className="mt-3 text-sm text-[#b44325]">This Paddle plan and billing period are not configured.</p>
                )}
                {selectedPriceError && <p role="alert" className="mt-3 text-sm text-[#b44325]">{selectedPriceError}</p>}
                {checkoutError && <p role="alert" className="mt-3 text-sm text-[#b44325]">{checkoutError}</p>}
                <button
                  type="button"
                  onClick={() => void (reviewSummary ? confirmUpgrade() : beginUpgrade())}
                  disabled={
                    pending ||
                    checkoutOpen ||
                    !targetPlan ||
                    !selectedPrice ||
                    Boolean(selectedPriceConfigurationMissing || selectedPriceError) ||
                    !canInitialize ||
                    (!paddle && !hasActiveSubscription)
                  }
                  className="mt-5 w-full rounded-xl bg-[#e45b35] px-4 py-3.5 text-sm font-semibold text-white hover:bg-[#c94b29] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {pending
                    ? "Please wait…"
                    : reviewSummary
                      ? "Confirm plan change"
                      : hasActiveSubscription
                        ? "Review plan change"
                        : "Continue to Paddle Checkout"}
                </button>
                <p className="mt-3 text-center text-xs leading-5 text-[#8b968d]">
                  {hasActiveSubscription
                    ? "Existing subscriptions are changed through Paddle with a price preview first."
                    : "Your 7-day trial and first billing date are confirmed in Paddle Checkout."}
                </p>
              </section>
            </div>
          </section>
        </div>
      )}
    </UpgradeContext.Provider>
  );
}
