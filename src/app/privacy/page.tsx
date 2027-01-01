import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Learn what information PITLO processes, why it is used, and the choices available to you.",
  alternates: { canonical: "/privacy" },
};

const sections = [
  {
    title: "1. Information processed by PITLO",
    paragraphs: [
      <>
        <strong>Account and profile information.</strong> Supabase Auth processes
        account identifiers, email addresses, authentication data, and session
        information. Your profile may include brand name, description, voice,
        values, preferred words, and words to avoid.
      </>,
      <>
        <strong>Workspace content.</strong> PITLO processes project names,
        product URLs and descriptions, competitor URLs, advertising requests,
        brand context, generated analyses and strategies, creative variants,
        draft campaign content, and feedback that you submit or save.
      </>,
      <>
        <strong>Billing records.</strong> Paddle processes payment details and
        subscription checkout. PITLO stores limited billing records needed to
        associate a subscription with an account, including Paddle customer,
        subscription, price, product, and transaction identifiers; subscription
        status; customer email; and transaction status, currency, and total.
        PITLO does not receive or store your full payment card number through
        this integration.
      </>,
      <>
        <strong>Usage and technical information.</strong> PITLO records AI
        generation usage for plan limits and uses Vercel Analytics to measure
        site visits. Service providers may also process technical information
        needed to deliver their services.
      </>,
    ],
  },
  {
    title: "2. How information is used",
    paragraphs: [
      "Information is used to authenticate you, provide and save projects and profile settings, generate requested advertising content, enforce AI usage limits, process subscription events, provide billing management, respond to feedback, maintain the service, and protect it from misuse.",
      "When you request an analysis, relevant product-page text, competitor-page text, product description, advertising request, and brand context may be sent from PITLO's server to Google Gemini to generate the requested result. PITLO retrieves submitted public product and competitor URLs for that feature.",
    ],
  },
  {
    title: "3. Service providers",
    paragraphs: [
      "PITLO uses Supabase for authentication and database hosting, Google Gemini for AI generation, Vercel for hosting and site analytics, and Paddle for checkout and subscription billing. These providers process information as needed to provide their services and according to their applicable terms and privacy notices.",
      "Information may be processed in a country other than yours. PITLO does not sell personal information.",
    ],
  },
  {
    title: "4. Cookies and sessions",
    paragraphs: [
      "PITLO uses cookies to maintain Supabase authentication sessions. Vercel Analytics is included in the site to measure visits. You can manage cookies through your browser settings; disabling essential session cookies may prevent sign-in or account features from working.",
    ],
  },
  {
    title: "5. Retention and deletion",
    paragraphs: [
      "PITLO retains account, workspace, and billing information while needed to provide the service, maintain records, resolve disputes, and meet applicable legal obligations. The application does not publish a fixed retention schedule.",
      "You can delete projects through the application. To request access to, correction of, or deletion of account information, submit a message through the in-app Feedback feature. Some billing, security, or legal records may need to be retained where required or permitted by law.",
    ],
  },
  {
    title: "6. Security",
    paragraphs: [
      "PITLO uses measures present in its application and infrastructure, including authenticated access, database row-level security, HTTPS, and server-side handling of provider credentials. No method of transmission or storage can be guaranteed completely secure.",
    ],
  },
  {
    title: "7. Your privacy rights",
    paragraphs: [
      "Depending on where you live, you may have rights to access, correct, delete, export, restrict, or object to certain processing of your personal information, and to complain to a data-protection authority. Account holders can use the in-app Feedback feature to make a request. We may need to verify your identity before responding.",
    ],
  },
  {
    title: "8. Children and policy updates",
    paragraphs: [
      "PITLO is not intended for children under 13, and we do not knowingly seek to collect their personal information. We may update this Policy when the service or applicable requirements change. The latest version will be posted here with a revised effective date.",
    ],
  },
  {
    title: "9. Contact",
    paragraphs: [
      "For privacy questions or requests, account holders can submit a message through the in-app Feedback feature.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <>
      <main className="pitlo-legal-page min-h-screen bg-[var(--pitlo-ivory)] px-5 py-8 text-[var(--pitlo-ink)] sm:px-6 sm:py-12">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-center justify-between">
            <Link href="/" className="text-xl font-bold tracking-tight">
              PITLO<span className="text-[var(--pitlo-clay-ink)]">.</span>
            </Link>
            <Link
              href="/"
              className="text-sm font-semibold text-[var(--pitlo-muted)] hover:text-[var(--pitlo-clay-ink)]"
            >
              Back to home
            </Link>
          </div>
          <article className="mt-10 rounded-[2rem] bg-white p-7 shadow-sm sm:p-12">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--pitlo-clay-ink)]">
              Legal
            </p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
              Privacy Policy
            </h1>
            <p className="mt-5 leading-7 text-[var(--pitlo-muted)]">
              This Policy describes the information PITLO processes, how it is
              used, and the choices available to you.
            </p>
            <div className="mt-10 space-y-9">
              {sections.map((section) => (
                <section key={section.title}>
                  <h2 className="text-xl font-semibold">{section.title}</h2>
                  <div className="mt-3 space-y-4 leading-7 text-[var(--pitlo-muted)]">
                    {section.paragraphs.map((paragraph, index) => (
                      <p key={index}>{paragraph}</p>
                    ))}
                  </div>
                </section>
              ))}
              <p className="text-sm text-[var(--pitlo-olive-ink)]">
                Effective date: December 3, 2026.
              </p>
            </div>
          </article>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
