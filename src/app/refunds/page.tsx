import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = {
  title: "Refund Policy",
  description:
    "How to request a refund for a PITLO subscription and how cancellation affects future renewals.",
  alternates: { canonical: "/refunds" },
};

export default function RefundsPage() {
  return (
    <>
      <main className="pitlo-legal-page min-h-screen bg-[var(--pitlo-ivory)] px-5 py-8 text-[var(--pitlo-ink)] sm:px-6 sm:py-12">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-center justify-between">
            <Link href="/" className="text-xl font-bold tracking-tight">
              PITLO<span className="text-[var(--pitlo-clay-ink)]">.</span>
            </Link>
            <Link
              href="/"
              className="text-sm font-semibold text-[var(--pitlo-muted)] hover:text-[var(--pitlo-clay-ink)]"
            >
              Back to home
            </Link>
          </div>
          <article className="mt-10 rounded-[2rem] bg-white p-7 shadow-sm sm:p-12">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--pitlo-clay-ink)]">
              Billing
            </p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
              Refund Policy
            </h1>
            <p className="mt-5 leading-7 text-[var(--pitlo-muted)]">
              This policy explains how to ask about a refund for a PITLO
              subscription. It does not replace any rights you have under
              applicable consumer law.
            </p>

            <div className="mt-10 space-y-9 leading-7 text-[var(--pitlo-muted)]">
              <section>
                <h2 className="text-xl font-semibold text-[var(--pitlo-ink)]">
                  How to request a refund
                </h2>
                <p className="mt-3">
                  Contact PITLO through the in-app Feedback feature. Include
                  the account email used for
                  the subscription, the date and amount of the charge, and a
                  brief explanation. Do not send full payment-card details.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-[var(--pitlo-ink)]">
                  How requests are reviewed
                </h2>
                <p className="mt-3">
                  Refund requests are reviewed individually. This Policy does
                  not promise an automatic refund or specify a fixed request
                  window. The outcome may depend on the circumstances, the
                  payment record, Paddle&apos;s processing requirements, and
                  applicable law. If approved, the refund is processed through
                  the original payment provider and may take time to appear.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-[var(--pitlo-ink)]">
                  Cancellation and future renewals
                </h2>
                <p className="mt-3">
                  You can manage or cancel a subscription through the Paddle
                  customer portal available from your account. Cancellation
                  stops future renewals when it takes effect; the effective
                  date and any remaining access are shown in the subscription
                  details.
                </p>
                <p className="mt-4">
                  Cancelling and receiving a refund are separate actions.
                  Cancellation alone does not refund a charge that has already
                  been made. Submit a separate request if you want a charge
                  reviewed for a refund.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-[var(--pitlo-ink)]">
                  Your legal rights
                </h2>
                <p className="mt-3">
                  Nothing in this Policy limits mandatory consumer rights or
                  other legal remedies available to you. Where applicable law
                  gives you a right to cancel or receive a refund, that right
                  remains available.
                </p>
              </section>
              <p className="text-sm text-[var(--pitlo-olive-ink)]">
                Effective date: December 3, 2026.
              </p>
            </div>
          </article>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
