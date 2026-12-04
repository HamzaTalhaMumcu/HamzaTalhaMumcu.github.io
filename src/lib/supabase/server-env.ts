import "server-only";

import {
  resolveSupabaseAdminConfig,
  resolveSupabaseServerClientConfig,
} from "./server-config";

export function getSupabaseServerEnv() {
  return resolveSupabaseServerClientConfig({
    nextPublicUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    serverUrl: process.env.SUPABASE_URL,
    nextPublicPublishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    nextPublicAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    serverPublishableKey: process.env.SUPABASE_PUBLISHABLE_KEY,
  });
}

export function getSupabaseAdminEnv() {
  return resolveSupabaseAdminConfig({
    nextPublicUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    serverUrl: process.env.SUPABASE_URL,
    serverSecretKey: process.env.SUPABASE_SECRET_KEY,
    legacyServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });
}
