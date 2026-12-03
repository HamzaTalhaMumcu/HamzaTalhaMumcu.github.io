import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Support PITLO",
  description: "Contact PITLO support or explore available Paddle plans.",
  alternates: {
    canonical: "/support",
  },
};

export default async function SupportPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return (
    <main className="min-h-screen bg-[#f7f7f5] px-5 py-8 text-[#17201b] sm:px-6 sm:py-12">
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="text-xl font-bold tracking-tight">
          PITLO<span className="text-[#e45b35]">.</span>
        </Link>
        <div className="mt-6">
          <Link href={user ? "/dashboard" : "/login"} className="inline-flex rounded-xl border border-[#d8ddd7] px-4 py-2 text-sm font-semibold text-[#334038] hover:border-[#e45b35] hover:text-[#e45b35]">
            {user ? "Back to dashboard" : "Log in to continue"}
          </Link>
        </div>
        <section className="mt-12 rounded-[2rem] bg-white p-7 shadow-sm sm:p-10">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#e45b35]">Support PITLO</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight">How can we help?</h1>
          <p className="mt-5 leading-7 text-[#647068]">
            PITLO helps founders and teams turn product context into better advertising. For product support,
            billing questions, or plan information, contact us through your account or review the available plans.
          </p>
          <p className="mt-4 text-center text-xs leading-5 text-[#8b968d]">
            Subscription checkout and billing management are provided by Paddle.
          </p>
          <Link href="/pricing" className="mt-8 inline-flex w-full justify-center rounded-xl bg-[#17201b] px-4 py-3.5 font-semibold text-white hover:bg-[#2b3d32]">
            View Paddle plans
          </Link>
        </section>
      </div>
    </main>
  );
}
