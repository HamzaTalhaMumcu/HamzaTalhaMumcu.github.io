import Link from "next/link";

export default function WelcomePage() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-2xl items-center px-6 py-16 text-center">
      <div className="w-full">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#327044]">
          Checkout complete
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">
          Welcome to PITLO.
        </h1>
        <p className="mt-4 leading-7 text-[#647068]">
          Your payment was submitted successfully. Your account access is
          updated as Paddle processes the subscription.
        </p>
        <Link
          href="/dashboard"
          className="mt-8 inline-flex rounded-full bg-[#17201b] px-6 py-3 font-semibold text-white hover:bg-[#2b3d32]"
        >
          Go to dashboard
        </Link>
      </div>
    </main>
  );
}
