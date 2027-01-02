import { NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

const PROTECTED_PREFIXES = ["/dashboard", "/projects", "/profile", "/feedback"];

function supabaseConnectSources() {
  const candidates = [
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_URL,
  ]
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value));
  const sources = new Set<string>();

  for (const candidate of candidates) {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") continue;
      sources.add(parsed.origin);
      sources.add(`${parsed.protocol === "https:" ? "wss" : "ws"}://${parsed.host}`);
    } catch {
      // Ignore malformed values; missing env is reported by the Supabase clients.
    }
  }

  return Array.from(sources).join(" ");
}

function contentSecurityPolicy(nonce: string, pathname: string) {
  const developmentDirective =
    process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
  const paddleCheckoutEnabled =
    pathname === "/pricing" ||
    PROTECTED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    );
  const supabaseSources = supabaseConnectSources();
  const connectSources = [
    "'self'",
    ...(supabaseSources ? [supabaseSources] : []),
    "https://*.paddle.com",
  ].join(" ");
  const styleSources = [
    "'self'",
    `'nonce-${nonce}'`,
    ...(paddleCheckoutEnabled ? ["https://*.paddle.com"] : []),
  ].join(" ");

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `style-src ${styleSources}`,
    ...(paddleCheckoutEnabled ? ["style-src-attr 'unsafe-inline'"] : []),
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${developmentDirective} https://cdn.paddle.com https://*.paddle.com`,
    `connect-src ${connectSources}`,
    "frame-src 'self' https://*.paddle.com",
    "worker-src 'self' blob:",
    "upgrade-insecure-requests",
  ].join("; ");
}

function applySecurityHeaders(
  response: NextResponse,
  contentSecurityPolicyHeader: string,
) {
  response.headers.set("Content-Security-Policy", contentSecurityPolicyHeader);
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), usb=(), payment=()",
  );
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  response.headers.set("Cross-Origin-Resource-Policy", "same-origin");
}

export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const contentSecurityPolicyHeader = contentSecurityPolicy(
    nonce,
    request.nextUrl.pathname,
  );
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", contentSecurityPolicyHeader);

  const requestWithNonce = new NextRequest(request, { headers: requestHeaders });
  const { response, user } = await updateSession(requestWithNonce);
  const { pathname } = request.nextUrl;

  if (
    PROTECTED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )
    && !user
  ) {
    const redirectResponse = NextResponse.redirect(new URL("/login", request.url));
    for (const cookie of response.cookies.getAll()) {
      redirectResponse.cookies.set(cookie);
    }
    applySecurityHeaders(redirectResponse, contentSecurityPolicyHeader);
    return redirectResponse;
  }

  applySecurityHeaders(response, contentSecurityPolicyHeader);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
