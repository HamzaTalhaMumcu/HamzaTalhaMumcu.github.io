import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default function WelcomePage() {
  return (
    <main className="pitlo-app-page pitlo-app-page--narrow mx-auto flex min-h-[70vh] max-w-2xl items-center px-6 py-16 text-center">
      <div className="w-full">
        <p className="pitlo-kicker">
          Checkout complete
        </p>
        <h1 className="pitlo-display mt-3 text-4xl font-semibold tracking-tight">
          Welcome to PITLO.
        </h1>
        <p className="mt-4 leading-7 text-[var(--pitlo-muted)]">
          Your payment was submitted successfully. Paddle is processing the
          subscription and your account access will reflect the confirmed
          status.
        </p>
        <Link
          href="/dashboard"
          className="mt-8 inline-flex rounded-full bg-[var(--pitlo-ink)] px-6 py-3 font-semibold text-white hover:bg-[#2b3d32]"
        >
          Go to dashboard
        </Link>
      </div>
    </main>
  );
}
