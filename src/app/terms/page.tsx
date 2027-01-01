import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Read the terms that apply to your access to and use of PITLO.",
  alternates: { canonical: "/terms" },
};

const sections = [
  {
    title: "1. About the service",
    paragraphs: [
      "PITLO is a web-based, AI-assisted advertising workspace. It helps users analyze product information and create audience insights, positioning, advertising strategies, creative directions, hooks, copy, and draft campaign materials.",
      "These Terms of Service apply when you visit or use PITLO, including its free and paid features. By using the service, you agree to these terms and applicable law.",
    ],
  },
  {
    title: "2. Accounts and security",
    paragraphs: [
      "You are responsible for providing accurate account information, keeping your sign-in credentials secure, and activity performed through your account. If you believe your account has been accessed without authorization, contact PITLO promptly; account holders can submit a message through the in-app Feedback feature. Do not include passwords or full payment-card details in a message.",
      "You must be legally able to enter into these terms. If you use PITLO for an organization, you confirm that you are authorized to accept these terms on its behalf.",
    ],
  },
  {
    title: "3. Acceptable use",
    paragraphs: [
      "Use PITLO only for lawful purposes and only with content you have the right to provide. Do not use the service to infringe rights, submit unlawful or harmful content, distribute malicious code, bypass usage limits, probe or disrupt the service, or attempt unauthorized access to accounts or systems.",
      "You are responsible for checking that your use of generated material complies with applicable law, platform rules, and the rights of others.",
    ],
  },
  {
    title: "4. Your content and AI output",
    paragraphs: [
      "You retain your rights in the content you submit. You authorize PITLO to host and process that content as needed to provide and maintain the service, including processing relevant context through the AI and infrastructure providers described in the Privacy Policy.",
      "AI-generated material may be inaccurate, incomplete, or unsuitable for your situation. You must review it before use. PITLO does not promise advertising results, legal compliance, or that generated content is unique.",
    ],
  },
  {
    title: "5. Plans, payments, renewal, and cancellation",
    paragraphs: [
      "Plan features, the billing interval, the price, taxes, and any introductory terms are presented in Paddle checkout before you complete a purchase. Paddle processes subscription payments. Paid subscriptions renew at the stated interval unless cancelled.",
      "You can manage or cancel a subscription through the Paddle customer portal available from your account. The cancellation effective date and any remaining access are determined by the subscription details shown by Paddle. Cancelling stops future renewals when effective; it does not by itself refund a prior payment. Any refund request is handled under the Refund Policy and applicable law.",
      "If a payment fails or a subscription ends, access to paid features may be limited in line with the subscription status and the applicable plan terms.",
    ],
  },
  {
    title: "6. Changes and availability",
    paragraphs: [
      "PITLO may change, suspend, or discontinue features, including third-party integrations, AI models, and plan limits. We will make reasonable efforts to keep the service available, but uninterrupted or error-free access is not guaranteed. Third-party providers may also experience outages or change their services.",
      "We may suspend or terminate access when reasonably necessary to address a material breach of these terms, unlawful use, or a security risk. You may stop using PITLO at any time.",
    ],
  },
  {
    title: "7. Intellectual property",
    paragraphs: [
      "PITLO and its software, branding, and service materials are owned by PITLO or its licensors and are protected by applicable intellectual-property laws. These terms give you permission to use the service for its intended purpose; they do not transfer ownership of PITLO.",
      "You are responsible for obtaining rights to the materials you submit and for deciding whether and how to use generated output.",
    ],
  },
  {
    title: "8. Disclaimers and limitation of liability",
    paragraphs: [
      "To the extent permitted by law, PITLO is provided on an “as available” basis without a promise that it will be uninterrupted, error-free, or suitable for every purpose. Nothing in these terms excludes a warranty or right that cannot legally be excluded.",
      "To the extent permitted by law, PITLO is not liable for indirect or consequential loss, lost profits, or loss of data arising from use of the service. These terms do not limit liability that cannot lawfully be limited. Any legally permitted liability cap or other limitation must be reviewed and completed by the business owner before publication.",
    ],
  },
  {
    title: "9. Updates and contact",
    paragraphs: [
      "We may update these terms as the service changes. Updated terms will be posted on this page with a revised effective date. If you have a question or need to contact PITLO, account holders can submit a message through the in-app Feedback feature.",
    ],
  },
];

export default function TermsPage() {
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
              Terms of Service
            </h1>
            <p className="mt-5 leading-7 text-[var(--pitlo-muted)]">
              These terms explain the rules for using PITLO. Please read them
              together with our <Link className="underline" href="/privacy">Privacy Policy</Link>{" "}
              and <Link className="underline" href="/refunds">Refund Policy</Link>.
            </p>
            <div className="mt-10 space-y-9">
              {sections.map((section) => (
                <section key={section.title}>
                  <h2 className="text-xl font-semibold">{section.title}</h2>
                  <div className="mt-3 space-y-4 leading-7 text-[var(--pitlo-muted)]">
                    {section.paragraphs.map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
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
