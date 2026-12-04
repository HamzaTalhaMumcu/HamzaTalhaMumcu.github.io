type SupabaseServerEnvironmentValues = {
  nextPublicUrl?: string;
  serverUrl?: string;
  nextPublicPublishableKey?: string;
  nextPublicAnonKey?: string;
  serverPublishableKey?: string;
  serverSecretKey?: string;
  legacyServiceRoleKey?: string;
};

function requiredValue(name: string, value: string | undefined) {
  const trimmed = value?.trim();
  if (!trimmed) throw new Error(`Missing required environment variable: ${name}`);
  return trimmed;
}

function firstConfigured(...values: Array<string | undefined>) {
  return values.find((value) => Boolean(value?.trim()))?.trim();
}

export function resolveSupabaseServerClientConfig(
  env: SupabaseServerEnvironmentValues,
) {
  return {
    url: requiredValue(
      "NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL",
      firstConfigured(env.nextPublicUrl, env.serverUrl),
    ),
    publishableKey: requiredValue(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      firstConfigured(
        env.nextPublicPublishableKey,
        env.nextPublicAnonKey,
        env.serverPublishableKey,
      ),
    ),
  };
}

export function resolveSupabaseAdminConfig(
  env: SupabaseServerEnvironmentValues,
) {
  return {
    url: requiredValue(
      "NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL",
      firstConfigured(env.nextPublicUrl, env.serverUrl),
    ),
    secretKey: requiredValue(
      "SUPABASE_SECRET_KEY",
      firstConfigured(env.serverSecretKey, env.legacyServiceRoleKey),
    ),
  };
}
