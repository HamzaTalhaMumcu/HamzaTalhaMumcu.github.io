import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { getSupabaseAdminEnv } from "@/lib/supabase/server-env";

export function createAdminClient() {
  const { url, secretKey } = getSupabaseAdminEnv();
  return createSupabaseClient<Database>(
    url,
    secretKey,
    {
      auth: { autoRefreshToken: false, persistSession: false },
    },
  );
}
