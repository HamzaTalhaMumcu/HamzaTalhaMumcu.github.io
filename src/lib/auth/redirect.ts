const DISALLOWED_PREFIXES = ["/login", "/signup", "/auth"];

export function sanitizeNextPath(
  value: string | null | undefined,
  fallback = "/dashboard",
): string {
  const trimmed = value?.trim();
  if (
    !trimmed
    || !trimmed.startsWith("/")
    || trimmed.startsWith("//")
    || trimmed.includes("\\")
    || /[\u0000-\u001f\u007f]/.test(trimmed)
  ) {
    return fallback;
  }

  try {
    const base = "https://pitlo.invalid";
    const parsed = new URL(trimmed, base);
    if (parsed.origin !== base) return fallback;
    if (
      DISALLOWED_PREFIXES.some(
        (prefix) => parsed.pathname === prefix || parsed.pathname.startsWith(`${prefix}/`),
      )
    ) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
