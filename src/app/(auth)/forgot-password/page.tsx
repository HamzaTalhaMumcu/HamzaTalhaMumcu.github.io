import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export default function ForgotPasswordPage() {
  return (
    <main className="pitlo-auth-shell flex min-h-screen items-center justify-center">
      <div className="w-full max-w-md">
        <Link href="/" className="text-xl font-bold tracking-tight">
          PITLO<span className="text-[#d95d38]">.</span>
        </Link>
        <section className="pitlo-auth-single mt-8">
          <p className="pitlo-kicker">Account access</p>
          <h1 className="mt-3 text-3xl leading-tight">Reset your password</h1>
          <p className="mt-2 text-sm leading-6 text-[#5f625a]">
            We&apos;ll send a secure reset link to your email.
          </p>
          <div className="mt-7"><ForgotPasswordForm /></div>
          <p className="mt-6 text-center text-sm text-[#5f625a]">
            <Link href="/login" className="font-semibold text-[var(--pitlo-ink)] underline decoration-[#d95d38] underline-offset-4">
              Back to login
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
