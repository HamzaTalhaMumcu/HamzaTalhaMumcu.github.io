import Link from "next/link";
import { headers } from "next/headers";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

const features = [
  {
    number: "01",
    title: "Read the offer",
    text: "Turn product context into an audience, a clear promise, and useful differentiators.",
  },
  {
    number: "02",
    title: "Set a direction",
    text: "Build a practical strategy with channels, messaging pillars, and creative angles.",
  },
  {
    number: "03",
    title: "Make the first draft",
    text: "Start from hooks and ad copy you can refine into your next test.",
  },
];

export default async function Home() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: "PITLO",
        url: "https://www.pitlo.me/",
      },
      {
        "@type": "WebSite",
        name: "PITLO",
        url: "https://www.pitlo.me/",
        description:
          "PITLO turns your product into a clear audience, advertising strategy, hooks, and ad copy.",
      },
      {
        "@type": "SoftwareApplication",
        name: "PITLO",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web browser",
        url: "https://www.pitlo.me/",
        description:
          "PITLO turns your product into a clear audience, advertising strategy, hooks, and ad copy.",
      },
    ],
  };

  return (
    <>
      <main className="pitlo-marketing min-h-screen overflow-hidden bg-[#f2f0e8] text-[var(--pitlo-ink)]">
        <script
          type="application/ld+json"
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
          }}
        />
        <nav
          aria-label="Main navigation"
          className="mx-auto flex max-w-[90rem] items-center justify-between border-b border-[#c9c7bd] px-5 py-5 sm:px-8"
        >
          <Link href="/" className="text-xl font-bold tracking-tight">
            PITLO<span className="text-[#d95d38]">.</span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-5">
            <Link
              href="/pricing"
              className="hidden px-3 py-2 text-sm font-medium hover:text-[var(--pitlo-clay-ink)] sm:inline-flex"
            >
              Pricing
            </Link>
            <Link
              href="/login"
              className="px-3 py-2 text-sm font-medium hover:text-[var(--pitlo-clay-ink)]"
            >
              Log in
            </Link>
            <Link href="/signup" className="pitlo-primary-button">
              Start free <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </nav>

        <section className="mx-auto grid max-w-[90rem] gap-12 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:gap-16 lg:py-24">
          <div>
            <p className="pitlo-kicker">Advertising &amp; business operations</p>
            <h1 className="pitlo-display mt-6 max-w-3xl text-5xl leading-[1.02] sm:text-7xl">
              Good campaigns start with a clear point of view.
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-[#5f625a]">
              PITLO turns the details of your product into a focused audience,
              an advertising direction, and a useful first set of creative.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/signup" className="pitlo-primary-button">
                Create a project <span aria-hidden="true">↗</span>
              </Link>
              <Link href="/pricing" className="pitlo-secondary-button">
                Compare plans
              </Link>
            </div>
            <p className="mt-5 text-xs leading-5 text-[#5f625a]">
              Start with a product URL. Keep control of what you publish.
            </p>
          </div>

          <div
            aria-label="Illustrative preview of a campaign workspace"
            className="relative border border-[var(--pitlo-ink)] bg-[var(--pitlo-ink)] p-3 text-[#f2f0e8] sm:p-5"
          >
            <div className="flex items-center justify-between border-b border-white/20 pb-4">
              <div>
                <p className="font-mono text-[0.65rem] uppercase tracking-[0.16em] text-[#c9c7bd]">
                  PITLO / Working view
                </p>
                <p className="mt-1 text-sm font-semibold">Campaign brief</p>
              </div>
              <span className="border border-[#c9c7bd]/60 px-2.5 py-1 font-mono text-[0.65rem] uppercase tracking-wider text-[#f2f0e8]">
                Draft
              </span>
            </div>
            <div className="grid gap-6 py-6 sm:grid-cols-[1fr_.8fr] sm:py-8">
              <div>
                <p className="pitlo-kicker">Starting point</p>
                <h2 className="pitlo-display mt-3 text-3xl leading-tight">
                  One product. A sharper story.
                </h2>
                <p className="mt-4 text-sm leading-6 text-[#c9c7bd]">
                  Organize audience context, positioning, message angles, and
                  creative in one working brief.
                </p>
              </div>
              <div className="border-l border-white/20 pl-5">
                <p className="font-mono text-[0.65rem] uppercase tracking-[0.14em] text-[#c9c7bd]">
                  Brief sections
                </p>
                <ol className="mt-3 divide-y divide-white/15 text-sm">
                  {["Product read", "Audience", "First test", "Creative"].map(
                    (item, index) => (
                      <li
                        key={item}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <span className="text-[#c9c7bd]">{item}</span>
                        <span className="font-mono text-xs text-[#d95d38]">
                          0{index + 1}
                        </span>
                      </li>
                    ),
                  )}
                </ol>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/20 pt-4 text-xs text-[#c9c7bd]">
              <span>Structured for people doing the work.</span>
              <span className="font-mono uppercase tracking-wider">
                Example layout
              </span>
            </div>
          </div>
        </section>

        <section className="border-y border-[#c9c7bd] bg-[#faf9f5] px-5 py-16 sm:px-8 sm:py-20">
          <div className="mx-auto max-w-[90rem]">
            <div className="grid gap-6 border-b border-[#c9c7bd] pb-8 md:grid-cols-[.65fr_1.35fr] md:items-end">
              <p className="pitlo-kicker">A working system, not a black box</p>
              <h2 className="pitlo-display max-w-3xl text-4xl leading-tight sm:text-5xl">
                From product context to a campaign worth testing.
              </h2>
            </div>
            <div className="grid md:grid-cols-3">
              {features.map((feature) => (
                <article
                  key={feature.number}
                  className="border-b border-[#c9c7bd] py-7 md:border-b-0 md:border-r md:px-6 md:first:pl-0 md:last:border-r-0 md:last:pr-0"
                >
                  <span className="font-mono text-sm text-[var(--pitlo-clay-ink)]">
                    {feature.number}
                  </span>
                  <h3 className="mt-5 text-xl font-semibold">{feature.title}</h3>
                  <p className="mt-3 max-w-sm text-sm leading-6 text-[#5f625a]">
                    {feature.text}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#74785c] px-5 py-16 text-white sm:px-8 sm:py-20">
          <div className="mx-auto grid max-w-[90rem] gap-10 lg:grid-cols-[.7fr_1.3fr]">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-white">
                A practical sequence
              </p>
              <h2 className="pitlo-display mt-4 max-w-md text-4xl leading-tight sm:text-5xl">
                Get from blank page to first draft.
              </h2>
            </div>
            <ol className="grid border-t border-white/35 sm:grid-cols-3">
              {[
                "Add your product URL and context.",
                "Review audience, positioning, and strategy.",
                "Shape the hooks and copy into a test.",
              ].map((text, index) => (
                <li
                  key={text}
                  className="border-b border-white/35 py-5 sm:border-b-0 sm:border-r sm:px-5 sm:first:pl-0 sm:last:border-r-0"
                >
                  <span className="font-mono text-sm text-white">
                    0{index + 1}
                  </span>
                  <p className="mt-7 max-w-xs font-medium leading-6">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="bg-[#d95d38] px-5 py-14 text-white sm:px-8 sm:py-16">
          <div className="mx-auto flex max-w-[90rem] flex-col justify-between gap-7 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em]">
                Build your next brief
              </p>
              <h2 className="pitlo-display mt-3 max-w-2xl text-4xl leading-tight sm:text-5xl">
                Make the next campaign easier to start.
              </h2>
            </div>
            <Link
              href="/signup"
              className="inline-flex min-h-12 items-center justify-center border border-white px-5 py-3 font-semibold text-white hover:bg-white hover:text-[var(--pitlo-ink)]"
            >
              Start free <span className="ml-2" aria-hidden="true">↗</span>
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
