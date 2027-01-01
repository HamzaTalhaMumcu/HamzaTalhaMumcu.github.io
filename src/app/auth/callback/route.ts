import { NextResponse } from "next/server";
import { sanitizeNextPath } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/server";

const AUTH_CALLBACK_ERROR = "auth_callback_failed";

function loginErrorRedirect(request: Request, code: string) {
  const target = new URL("/login", request.url);
  target.searchParams.set("error", code);
  return NextResponse.redirect(target);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");
  const next = sanitizeNextPath(url.searchParams.get("next"));
  if (error) {
    return loginErrorRedirect(request, AUTH_CALLBACK_ERROR);
  }
  if (code) {
    const supabase = await createClient();
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) {
      console.error("Auth callback exchange failed:", exchangeError.code ?? "unknown_error");
      return loginErrorRedirect(request, AUTH_CALLBACK_ERROR);
    }
  }
  return NextResponse.redirect(new URL(next, request.url));
}
