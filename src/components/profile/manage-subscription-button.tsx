"use client";

import { useState } from "react";
import { createPaddlePortalSession } from "@/lib/paddle/portal";

export function ManageSubscriptionButton() {
  const [error, setError] = useState("");
  const [opening, setOpening] = useState(false);

  async function openPortal() {
    setOpening(true);
    setError("");
    const result = await createPaddlePortalSession();
    if ("error" in result && result.error) {
      setError(result.error);
      setOpening(false);
      return;
    }
    if ("url" in result && result.url) {
      window.location.assign(result.url);
    }
  }

  return (
    <div className="sm:text-right">
      <button
        type="button"
        onClick={openPortal}
        disabled={opening}
        className="rounded-xl bg-[var(--pitlo-ink)] px-4 py-3 text-sm font-semibold text-white hover:bg-[#2b3d32] disabled:opacity-60"
      >
        {opening ? "Opening portal…" : "Manage in Paddle"}
      </button>
      {error && <p className="mt-2 max-w-xs text-sm text-[#b64d35]">{error}</p>}
    </div>
  );
}
