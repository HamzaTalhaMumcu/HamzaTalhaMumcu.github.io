"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { sanitizeNextPath } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/client";

function authErrorMessage(value: string) {
  const message = value.trim();
  if (message.toLowerCase().includes("user already registered")) {
    return "This email address is already registered. Try logging in instead.";
  }
  if (message.toLowerCase().includes("email signups are disabled")) {
    return "Email sign-ups are currently disabled in the Supabase settings.";
  }
  if (message.toLowerCase().includes("redirect") || message.toLowerCase().includes("not allowed")) {
    return "The sign-up redirect is not allowed. Check your Supabase URL Configuration settings.";
  }
  if (message.toLowerCase().includes("invalid api key")) {
    return "The authentication service is not configured correctly.";
  }
  if (message.toLowerCase().includes("invalid login credentials")) {
    return "Email or password is incorrect.";
  }
  return "Authentication could not be completed. Please try again.";
}

function callbackErrorMessage() {
  return "Sign-in could not be completed. Please try again.";
}

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(() => (
    typeof window === "undefined"
      ? null
      : new URLSearchParams(window.location.search).get("error")
        ? callbackErrorMessage()
        : null
  ));
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const nextPath = sanitizeNextPath(
        new URLSearchParams(window.location.search).get("next"),
      );
      const normalizedEmail = email.trim().toLowerCase();
      const result = mode === "login"
        ? await supabase.auth.signInWithPassword({ email: normalizedEmail, password })
        : await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
          },
        });

      if (result.error) {
        setError(authErrorMessage(result.error.message));
      } else if (mode === "signup" && !result.data.session) {
        setError("Sign-up complete. Check your email to activate your account.");
      } else {
        router.push(nextPath);
        router.refresh();
      }
    } catch (caughtError) {
      console.error(
        "Authentication request failed:",
        caughtError instanceof Error ? caughtError.name : "unknown_error",
      );
      setError("An authentication connection error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return <form onSubmit={submit} className="space-y-5">
    <label className="block text-sm font-medium text-[var(--pitlo-ink)]">Email<input name="email" autoComplete="email" required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-2 w-full border border-[#c9c7bd] bg-white px-4 py-3 outline-none focus:ring-2 focus:ring-[#d95d38]" /></label>
    <label className="block text-sm font-medium text-[var(--pitlo-ink)]">Password<input name="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={6} type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-2 w-full border border-[#c9c7bd] bg-white px-4 py-3 outline-none focus:ring-2 focus:ring-[#d95d38]" /></label>
    {error && <p role="alert" className="rounded-xl bg-[#fff0eb] px-4 py-3 text-sm text-[var(--pitlo-error-ink)]">{error}</p>}
    <button type="submit" disabled={loading} className="w-full border border-[var(--pitlo-ink)] bg-[var(--pitlo-ink)] px-4 py-3 font-semibold text-white hover:border-[#d95d38] hover:bg-[#d95d38] disabled:cursor-not-allowed disabled:opacity-60">{loading ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}</button>
  </form>;
}
