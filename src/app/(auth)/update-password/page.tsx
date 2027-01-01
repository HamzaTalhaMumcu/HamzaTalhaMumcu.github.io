import Link from "next/link";
import { UpdatePasswordForm } from "@/components/auth/update-password-form";

export default function UpdatePasswordPage() {
  return (
    <main className="pitlo-auth-shell flex min-h-screen items-center justify-center">
      <div className="w-full max-w-md">
        <Link href="/" className="text-xl font-bold tracking-tight">
          PITLO<span className="text-[#d95d38]">.</span>
        </Link>
        <section className="pitlo-auth-single mt-8">
          <p className="pitlo-kicker">Account access</p>
          <h1 className="mt-3 text-3xl leading-tight">Choose a new password</h1>
          <p className="mt-2 text-sm leading-6 text-[#5f625a]">
            Set a new password for your PITLO account.
          </p>
          <div className="mt-7"><UpdatePasswordForm /></div>
        </section>
      </div>
    </main>
  );
}
