import { resolveSupabaseClientConfig } from "./config";

export function getSupabaseEnv() {
  return resolveSupabaseClientConfig({
    nextPublicUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    nextPublicPublishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    nextPublicAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
}
