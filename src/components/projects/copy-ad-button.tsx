"use client";

import { useState } from "react";

export function CopyAdButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      console.error("Could not copy ad content:", error);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="mt-4 rounded-lg border border-[var(--pitlo-stone)] px-3 py-1.5 text-sm font-semibold text-[var(--pitlo-muted)] hover:border-[var(--pitlo-clay-ink)] hover:text-[var(--pitlo-clay-ink)]"
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}
