"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SignOutButton } from "./sign-out-button";

export function MobileNav() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="mobile-navigation"
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        onClick={() => setOpen((current) => !current)}
        className="flex h-10 w-10 flex-col items-center justify-center gap-1.5 rounded-md border border-[#c9c7bd] text-[var(--pitlo-ink)] focus-visible:outline-offset-2"
      >
        <span aria-hidden="true" className="h-0.5 w-5 bg-current" />
        <span aria-hidden="true" className="h-0.5 w-5 bg-current" />
        <span aria-hidden="true" className="h-0.5 w-5 bg-current" />
      </button>
      {open && (
        <nav id="mobile-navigation" aria-label="Workspace navigation" className="absolute left-0 right-0 top-full z-50 border-t border-[#c9c7bd] bg-[#faf9f5] px-4 py-3 shadow-lg">
          <Link href="/dashboard" onClick={() => setOpen(false)} className="block border-b border-[#d9d7cd] py-3 text-sm font-semibold text-[var(--pitlo-ink)]">Projects</Link>
          <Link href="/profile" onClick={() => setOpen(false)} className="block border-b border-[#d9d7cd] py-3 text-sm font-semibold text-[var(--pitlo-ink)]">Account &amp; billing</Link>
          <Link href="/feedback" onClick={() => setOpen(false)} className="block py-3 text-sm font-semibold text-[var(--pitlo-ink)]">Send feedback</Link>
          <div className="border-t border-[#d9d7cd] pt-3"><SignOutButton /></div>
        </nav>
      )}
    </div>
  );
}
