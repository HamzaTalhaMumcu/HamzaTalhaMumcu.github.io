"use client";

import { useFormStatus } from "react-dom";

export function AnalyzeButton({ hasInsight }: { hasInsight: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-xl bg-[var(--pitlo-clay-ink)] px-5 py-3 font-semibold text-white hover:bg-[var(--pitlo-clay-hover)] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "Analyzing..." : hasInsight ? "Refresh with AI" : "Analyze URL with AI"}
      {!pending && <span className="ml-1">→</span>}
    </button>
  );
}
