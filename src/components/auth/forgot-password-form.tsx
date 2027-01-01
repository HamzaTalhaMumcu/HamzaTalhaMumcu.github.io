"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setError(null);
    setLoading(true);
    try {
      const { error: resetError } = await createClient().auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: `${window.location.origin}/auth/callback?next=/update-password`,
      });
      if (resetError) {
        console.error("Password reset request failed:", resetError.name);
        setError("The password reset link could not be sent. Check the email address and try again.");
      } else {
        setMessage("A password reset link has been sent to your email address.");
      }
    } catch (caughtError) {
      console.error(
        "Password reset request failed:",
        caughtError instanceof Error ? caughtError.name : "unknown_error",
      );
      setError("The password reset link could not be sent. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return <form onSubmit={submit} className="space-y-5"><label className="block text-sm font-medium text-[var(--pitlo-ink)]">Email<input name="email" autoComplete="email" required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full border border-[#c9c7bd] bg-white px-4 py-3 outline-none focus:ring-2 focus:ring-[#d95d38]" /></label>{error && <p role="alert" className="border border-[#d95d38]/40 bg-[#fff0eb] px-4 py-3 text-sm">{error}</p>}{message && <p role="status" className="border border-[#74785c]/40 bg-[#e7e8df] px-4 py-3 text-sm text-[#4c503a]">{message}</p>}<button type="submit" disabled={loading} className="w-full border border-[var(--pitlo-ink)] bg-[var(--pitlo-ink)] px-4 py-3 font-semibold text-white hover:border-[#d95d38] hover:bg-[#d95d38] disabled:cursor-not-allowed disabled:opacity-60">{loading ? "Sending..." : "Send reset link"}</button></form>;
}
