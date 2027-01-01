import Link from "next/link";
import { submitFeedback } from "@/lib/actions/feedback";
import { SubmitButton } from "@/components/ui/submit-button";
import { createClient } from "@/lib/supabase/server";

const categoryLabels = {
  general: "General feedback",
  bug: "Report a bug",
  feature: "Feature request",
  improvement: "Product improvement",
} as const;

export default async function FeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ submitted?: string }>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { submitted } = await searchParams;
  const { data: previousFeedback } = await supabase
    .from("feedback")
    .select("id, category, message, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(5);

  return (
    <main className="pitlo-app-page pitlo-app-page--narrow mx-auto max-w-3xl px-6 py-12">
      <Link href="/dashboard" className="text-sm font-medium text-[var(--pitlo-muted)] hover:text-[var(--pitlo-clay-ink)]">
        ← Back to projects
      </Link>
      <div className="mt-8">
        <p className="pitlo-kicker">Help shape PITLO</p>
        <h1 className="pitlo-display mt-2 text-4xl tracking-tight">Share your feedback</h1>
        <p className="mt-3 max-w-xl leading-7 text-[var(--pitlo-muted)]">
          Tell us what is working, what is confusing, or what you would like to see next.
          Your feedback helps us build a better product.
        </p>
      </div>

      {submitted === "1" && (
        <div role="status" className="mt-8 border border-[#74785c]/40 bg-[#e7e8df] p-4 text-sm font-medium text-[#4c503a]">
          Thanks for your feedback. We appreciate you taking the time to help improve Pitlo.
        </div>
      )}

      <form action={submitFeedback} className="mt-8 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <label className="block text-sm font-semibold text-[var(--pitlo-ink)]" htmlFor="category">What is this about?</label>
        <select id="category" name="category" defaultValue="general" className="mt-2 w-full rounded-xl border border-[var(--pitlo-stone)] bg-white px-4 py-3 outline-none focus:border-[var(--pitlo-clay-ink)]">
          {Object.entries(categoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <label className="mt-6 block text-sm font-semibold text-[var(--pitlo-ink)]" htmlFor="message">Your feedback</label>
        <textarea id="message" name="message" required minLength={10} maxLength={2000} rows={7} placeholder="What would you like us to know?" className="mt-2 w-full resize-y rounded-xl border border-[var(--pitlo-stone)] bg-white px-4 py-3 leading-6 outline-none focus:border-[var(--pitlo-clay-ink)]" />
        <div className="mt-5 flex items-center justify-between gap-4">
          <p className="text-xs text-[var(--pitlo-olive-ink)]">10–2,000 characters</p>
          <SubmitButton idleLabel="Send feedback" pendingLabel="Sending..." className="rounded-xl bg-[var(--pitlo-ink)] px-5 py-3 font-semibold text-white hover:bg-[#2b3d32]" />
        </div>
      </form>

      {previousFeedback?.length ? (
        <section className="mt-8 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-[0.15em] text-[var(--pitlo-clay-ink)]">Your previous feedback</p>
          <div className="mt-4 divide-y divide-[var(--pitlo-line)]">
            {previousFeedback.map((item) => (
              <article key={item.id} className="py-4 first:pt-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[var(--pitlo-ink)]">{categoryLabels[item.category]}</p>
                  <time className="text-xs text-[var(--pitlo-olive-ink)]" dateTime={item.created_at}>{new Date(item.created_at).toLocaleDateString("en-US")}</time>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[var(--pitlo-muted)]">{item.message}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
