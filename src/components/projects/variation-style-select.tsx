"use client";

import { useState } from "react";
import { usePlanUpgrade } from "@/components/billing/plan-upgrade-provider";
import type { FeatureKey } from "@/lib/billing/plan-access";

const STYLES: Array<{ value: string; label: string; feature: FeatureKey }> = [
  { value: "balanced", label: "Balanced", feature: "variationBalanced" },
  { value: "direct-response", label: "Direct response · Starter", feature: "variationDirectResponse" },
  { value: "educational", label: "Educational · Pro", feature: "variationEducational" },
  { value: "contrarian", label: "Contrarian · Pro", feature: "variationContrarian" },
];

export function VariationStyleSelect() {
  const [selected, setSelected] = useState("balanced");
  const { canUseFeature, requestUpgrade } = usePlanUpgrade();
  return (
    <select
      name="variation_style"
      value={selected}
      onChange={(event) => {
        const next = STYLES.find((style) => style.value === event.target.value);
        if (!next) return;
        if (!canUseFeature(next.feature)) {
          requestUpgrade(next.feature);
          return;
        }
        setSelected(next.value);
      }}
      className="ml-2 rounded-lg bg-white px-2 py-1 text-[var(--pitlo-ink)]"
    >
      {STYLES.map((style) => (
        <option key={style.value} value={style.value}>
          {style.label}
        </option>
      ))}
    </select>
  );
}
