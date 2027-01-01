import Link from "next/link";

const links = [
  { href: "/pricing", label: "Pricing" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/refunds", label: "Refund Policy" },
];

export function SiteFooter() {
  return (
    <footer className="bg-[var(--pitlo-ink)] px-5 py-8 text-[#c9c7bd] sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-5 border-t border-white/15 pt-6 text-sm sm:flex-row sm:items-center sm:justify-between">
        <Link href="/" className="font-bold tracking-tight text-white">
          PITLO<span className="text-[var(--pitlo-clay-ink)]">.</span>
        </Link>
        <nav aria-label="Legal and pricing" className="flex flex-wrap gap-x-5 gap-y-2">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="hover:text-white">
              {link.label}
            </Link>
          ))}
        </nav>
        <p>© {new Date().getFullYear()} PITLO</p>
      </div>
    </footer>
  );
}
