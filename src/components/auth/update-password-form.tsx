"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function UpdatePasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (password !== confirmation) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const { error: updateError } = await createClient().auth.updateUser({ password });
      if (updateError) {
        console.error("Password update failed:", updateError.name);
        setError("The password could not be updated. Request a new reset link and try again.");
      } else {
        router.push("/dashboard");
      }
    } catch (caughtError) {
      console.error(
        "Password update failed:",
        caughtError instanceof Error ? caughtError.name : "unknown_error",
      );
      setError("The password could not be updated. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return <form onSubmit={submit} className="space-y-5"><label className="block text-sm font-medium text-[var(--pitlo-ink)]">New password<input name="password" autoComplete="new-password" required minLength={6} type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full border border-[#c9c7bd] bg-white px-4 py-3 outline-none focus:ring-2 focus:ring-[#d95d38]" /></label><label className="block text-sm font-medium text-[var(--pitlo-ink)]">Confirm password<input name="password_confirmation" autoComplete="new-password" required minLength={6} type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="mt-2 w-full border border-[#c9c7bd] bg-white px-4 py-3 outline-none focus:ring-2 focus:ring-[#d95d38]" /></label>{error && <p role="alert" className="border border-[#d95d38]/40 bg-[#fff0eb] px-4 py-3 text-sm">{error}</p>}<button type="submit" disabled={loading} className="w-full border border-[var(--pitlo-ink)] bg-[var(--pitlo-ink)] px-4 py-3 font-semibold text-white hover:border-[#d95d38] hover:bg-[#d95d38] disabled:cursor-not-allowed disabled:opacity-60">{loading ? "Saving..." : "Update password"}</button></form>;
}
