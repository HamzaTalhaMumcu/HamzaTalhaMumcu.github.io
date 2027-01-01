import Link from "next/link";
import { AuthForm } from "@/components/auth/auth-form";

export default function LoginPage() {
  return (
    <main className="pitlo-auth-shell">
      <div className="pitlo-auth-layout">
        <aside className="pitlo-auth-aside">
          <div>
            <Link href="/" className="text-xl font-bold tracking-tight">
              PITLO<span className="text-[#d95d38]">.</span>
            </Link>
            <p className="pitlo-kicker mt-24">Advertising, with a point of view</p>
            <h2 className="pitlo-display mt-5 max-w-lg text-5xl leading-[1.05]">
              Start with the thinking behind the campaign.
            </h2>
            <p className="mt-6 max-w-md text-base leading-7 text-[#c9c7bd]">
              Keep your product context, messaging decisions, and creative
              drafts together as the work takes shape.
            </p>
          </div>
          <div className="grid grid-cols-2 border-t border-white/20 pt-5 text-sm">
            <p className="border-r border-white/20 pr-4 text-[#c9c7bd]">
              01 <span className="mt-2 block text-white">Understand the offer</span>
            </p>
            <p className="pl-4 text-[#c9c7bd]">
              02 <span className="mt-2 block text-white">Shape the creative</span>
            </p>
          </div>
        </aside>
        <section className="pitlo-auth-content">
          <div className="pitlo-auth-panel">
            <Link href="/" className="mb-8 inline-flex text-xl font-bold tracking-tight lg:hidden">
              PITLO<span className="text-[#d95d38]">.</span>
            </Link>
            <p className="pitlo-kicker">Welcome back</p>
            <h1 className="mt-3 text-4xl leading-tight">Let&apos;s get to work.</h1>
            <p className="mt-3 text-sm leading-6 text-[#5f625a]">
              Sign in to continue building your advertising work.
            </p>
            <div className="mt-8">
              <AuthForm mode="login" />
            </div>
            <p className="mt-5 text-center text-sm">
              <Link href="/forgot-password" className="font-semibold text-[#9c3e25] underline decoration-[#d95d38]/40 underline-offset-4">
                Forgot password?
              </Link>
            </p>
            <p className="mt-8 border-t border-[#d9d7cd] pt-5 text-center text-sm text-[#5f625a]">
              New to PITLO?{" "}
              <Link href="/signup" className="font-semibold text-[var(--pitlo-ink)] underline decoration-[#d95d38] underline-offset-4">
                Create an account
              </Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
