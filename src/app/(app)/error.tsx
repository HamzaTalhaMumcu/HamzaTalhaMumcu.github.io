"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application error:", error.name, error.digest ?? "unknown_digest");
  }, [error]);

  return (
    <main className="pitlo-app-page pitlo-app-page--narrow mx-auto flex min-h-[70vh] max-w-2xl items-center px-6 py-12">
      <section className="pitlo-card w-full p-8 text-center sm:p-12">
        <p className="pitlo-kicker">
          Something went wrong
        </p>
        <h1 className="pitlo-display mt-3 text-3xl font-semibold tracking-tight text-[var(--pitlo-ink)]">
          We could not complete that request.
        </h1>
        <p className="mx-auto mt-3 max-w-md leading-6 text-[var(--pitlo-muted)]">
          Your data is safe. Please try again, or return to your projects and continue from there.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={reset}
            className="rounded-xl bg-[var(--pitlo-clay-ink)] px-5 py-3 font-semibold text-white hover:bg-[var(--pitlo-clay-ink)]"
          >
            Try again
          </button>
          <Link
            href="/dashboard"
            className="rounded-xl border border-[var(--pitlo-stone)] px-5 py-3 font-semibold text-[var(--pitlo-ink)] hover:border-[var(--pitlo-clay-ink)] hover:text-[var(--pitlo-clay-ink)]"
          >
            Back to projects
          </Link>
        </div>
      </section>
    </main>
  );
}
