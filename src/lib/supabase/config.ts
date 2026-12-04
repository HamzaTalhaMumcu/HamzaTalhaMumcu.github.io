type SupabaseClientEnvironmentValues = {
  nextPublicUrl?: string;
  nextPublicPublishableKey?: string;
  nextPublicAnonKey?: string;
};

function requiredValue(name: string, value: string | undefined) {
  const trimmed = value?.trim();
  if (!trimmed) throw new Error(`Missing required environment variable: ${name}`);
  return trimmed;
}

function firstConfigured(...values: Array<string | undefined>) {
  return values.find((value) => Boolean(value?.trim()))?.trim();
}

export function resolveSupabaseClientConfig(
  env: SupabaseClientEnvironmentValues,
) {
  return {
    url: requiredValue("NEXT_PUBLIC_SUPABASE_URL", env.nextPublicUrl),
    publishableKey: requiredValue(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      firstConfigured(env.nextPublicPublishableKey, env.nextPublicAnonKey),
    ),
  };
}
