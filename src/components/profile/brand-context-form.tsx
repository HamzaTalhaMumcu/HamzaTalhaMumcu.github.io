"use client";

import { useActionState } from "react";
import { saveBrandProfileWithState } from "@/lib/actions/brand";
import { FeatureUpgradeButton, usePlanUpgrade } from "@/components/billing/plan-upgrade-provider";

type BrandValues = {
  brand_name?: string | null;
  brand_description?: string | null;
  brand_voice?: string | null;
  brand_values?: string | null;
  preferred_words?: string | null;
  avoid_words?: string | null;
};

const initialState: { error?: string; success?: string } = {};

export function BrandContextForm({ brand }: { brand: BrandValues | null }) {
  const [state, action, pending] = useActionState(saveBrandProfileWithState, initialState);
  const { canUseFeature, requestUpgrade } = usePlanUpgrade();
  const hasFullBrandBrain = canUseFeature("fullBrandBrain");
  const lockedFieldProps = {
    readOnly: !hasFullBrandBrain,
    onFocus: () => {
      if (!hasFullBrandBrain) requestUpgrade("fullBrandBrain");
    },
  };
  return (
    <form action={action} className="mt-6 grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-medium text-[#334038]">Brand name<input name="brand_name" defaultValue={brand?.brand_name ?? ""} className="mt-2 w-full rounded-xl border border-[#d8ddd7] px-4 py-3 outline-none focus:border-[#e45b35]" /></label>
      <label className="text-sm font-medium text-[#334038]">Brand voice<input name="brand_voice" defaultValue={brand?.brand_voice ?? ""} placeholder="e.g. clear, warm, confident" className="mt-2 w-full rounded-xl border border-[#d8ddd7] px-4 py-3 outline-none focus:border-[#e45b35]" /></label>
      <label className="text-sm font-medium text-[#334038] sm:col-span-2">Brand description<textarea name="brand_description" rows={3} defaultValue={brand?.brand_description ?? ""} className="mt-2 w-full resize-none rounded-xl border border-[#d8ddd7] px-4 py-3 outline-none focus:border-[#e45b35]" /></label>
      <label className="text-sm font-medium text-[#334038]">Brand values<textarea {...lockedFieldProps} name="brand_values" rows={3} defaultValue={hasFullBrandBrain ? brand?.brand_values ?? "" : ""} placeholder={hasFullBrandBrain ? "One value per line" : "Starter unlocks full Brand Brain"} className="mt-2 w-full resize-none rounded-xl border border-[#d8ddd7] px-4 py-3 outline-none focus:border-[#e45b35] read-only:bg-[#f1f1ec]" /></label>
      <label className="text-sm font-medium text-[#334038]">Preferred words<textarea {...lockedFieldProps} name="preferred_words" rows={3} defaultValue={hasFullBrandBrain ? brand?.preferred_words ?? "" : ""} placeholder={hasFullBrandBrain ? "Words and phrases to prefer" : "Starter unlocks full Brand Brain"} className="mt-2 w-full resize-none rounded-xl border border-[#d8ddd7] px-4 py-3 outline-none focus:border-[#e45b35] read-only:bg-[#f1f1ec]" /></label>
      <label className="text-sm font-medium text-[#334038] sm:col-span-2">Words or claims to avoid<textarea {...lockedFieldProps} name="avoid_words" rows={3} defaultValue={hasFullBrandBrain ? brand?.avoid_words ?? "" : ""} placeholder={hasFullBrandBrain ? "Words, claims, or tones to avoid" : "Starter unlocks full Brand Brain"} className="mt-2 w-full resize-none rounded-xl border border-[#d8ddd7] px-4 py-3 outline-none focus:border-[#e45b35] read-only:bg-[#f1f1ec]" /></label>
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className="w-fit rounded-xl bg-[#17201b] px-5 py-3 text-sm font-semibold text-white hover:bg-[#2b3d32] disabled:opacity-60">{pending ? "Saving..." : "Save brand context"}</button>
        <FeatureUpgradeButton
          feature="fullBrandBrain"
          className="ml-3 mt-2 rounded-xl border border-[#d8ddd7] bg-white px-4 py-3 text-sm font-semibold text-[#334038] hover:border-[#e45b35] hover:text-[#e45b35]"
        >
          {hasFullBrandBrain ? "Full Brand Brain included" : "Unlock full Brand Brain"}
        </FeatureUpgradeButton>
        {state.error && <p role="alert" className="mt-3 text-sm text-[#b44325]">{state.error}</p>}
        {state.success && <p role="status" className="mt-3 text-sm text-[#327044]">{state.success}</p>}
      </div>
    </form>
  );
}
