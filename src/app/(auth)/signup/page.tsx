import Link from "next/link";
import { AuthForm } from "@/components/auth/auth-form";

export default function SignupPage() {
  return (
    <main className="pitlo-auth-shell">
      <div className="pitlo-auth-layout">
        <aside className="pitlo-auth-aside">
          <div>
            <Link href="/" className="text-xl font-bold tracking-tight">
              PITLO<span className="text-[#d95d38]">.</span>
            </Link>
            <p className="pitlo-kicker mt-24">A working space for marketers</p>
            <h2 className="pitlo-display mt-5 max-w-lg text-5xl leading-[1.05]">
              Turn product knowledge into a stronger first draft.
            </h2>
            <p className="mt-6 max-w-md text-base leading-7 text-[#c9c7bd]">
              Start with what you know about the product. Build an audience,
              strategy, and creative direction from there.
            </p>
          </div>
          <p className="border-t border-white/20 pt-5 text-sm text-[#c9c7bd]">
            PITLO / Advertising &amp; business operations
          </p>
        </aside>
        <section className="pitlo-auth-content">
          <div className="pitlo-auth-panel">
            <Link href="/" className="mb-8 inline-flex text-xl font-bold tracking-tight lg:hidden">
              PITLO<span className="text-[#d95d38]">.</span>
            </Link>
            <p className="pitlo-kicker">Start free</p>
            <h1 className="mt-3 text-4xl leading-tight">Start with a project.</h1>
            <p className="mt-3 text-sm leading-6 text-[#5f625a]">
              Create an account and give your product a place to begin.
            </p>
            <div className="mt-8">
              <AuthForm mode="signup" />
            </div>
            <p className="mt-8 border-t border-[#d9d7cd] pt-5 text-center text-sm text-[#5f625a]">
              Already have an account?{" "}
              <Link href="/login" className="font-semibold text-[var(--pitlo-ink)] underline decoration-[#d95d38] underline-offset-4">
                Log in
              </Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
