"use client";

import { useState } from "react";

function CopyButton({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setFailed(false);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setFailed(true);
      window.setTimeout(() => setFailed(false), 2200);
    }
  }
  return <button type="button" onClick={copy} className="rounded-lg border border-[var(--pitlo-stone)] px-2.5 py-1 text-xs font-semibold text-[var(--pitlo-muted)] hover:border-[var(--pitlo-clay-ink)] hover:text-[var(--pitlo-clay-ink)]">{failed ? "Copy failed" : copied ? "Copied" : label}</button>;
}

export function CopyPasteCard({
  title,
  body,
  cta,
  angle,
}: {
  title: string;
  body: string;
  cta?: string;
  angle?: string;
}) {
  const all = [title, body, cta].filter(Boolean).join("\n\n");
  return (
    <article className="rounded-2xl border border-[var(--pitlo-line)] p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--pitlo-olive-ink)]">Copy-paste creative</p>
        <CopyButton label="Copy all" value={all} />
      </div>
      {angle && <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-[var(--pitlo-clay-ink)]">{angle}</p>}
      {[
        ["Hook", title],
        ["Primary text", body],
        ["Headline / CTA", cta],
      ].filter(([, value]) => value).map(([label, value]) => (
        <div key={label} className="mt-4 rounded-xl bg-[var(--pitlo-paper)] p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--pitlo-olive-ink)]">{label}</p>
            <CopyButton label="Copy" value={value as string} />
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[var(--pitlo-ink)]">{value}</p>
        </div>
      ))}
    </article>
  );
}
