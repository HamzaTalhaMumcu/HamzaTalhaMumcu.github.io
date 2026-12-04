import assert from "node:assert/strict";
import test from "node:test";
import { resolveSupabaseClientConfig } from "./config.ts";
import {
  resolveSupabaseAdminConfig,
  resolveSupabaseServerClientConfig,
} from "./server-config.ts";

test("prefers the public publishable key for browser clients", () => {
  assert.deepEqual(
    resolveSupabaseClientConfig({
      nextPublicUrl: "https://current.supabase.co",
      nextPublicPublishableKey: "sb_publishable_current",
      nextPublicAnonKey: "legacy_anon",
      serverUrl: "https://server-only.supabase.co",
      serverSecretKey: "server-only-secret",
    }),
    {
      url: "https://current.supabase.co",
      publishableKey: "sb_publishable_current",
    },
  );
});

test("supports the legacy public anon key when no publishable key is configured", () => {
  assert.deepEqual(
    resolveSupabaseClientConfig({
      nextPublicUrl: "https://current.supabase.co",
      nextPublicAnonKey: "legacy_anon",
    }),
    {
      url: "https://current.supabase.co",
      publishableKey: "legacy_anon",
    },
  );
});

test("server clients fall back to integration URL and publishable key names", () => {
  assert.deepEqual(
    resolveSupabaseServerClientConfig({
      serverUrl: "https://integration.supabase.co",
      serverPublishableKey: "integration_publishable",
    }),
    {
      url: "https://integration.supabase.co",
      publishableKey: "integration_publishable",
    },
  );
});

test("admin client prefers the Supabase secret key and supports the old service-role name", () => {
  assert.deepEqual(
    resolveSupabaseAdminConfig({
      serverUrl: "https://integration.supabase.co",
      serverSecretKey: "current_secret",
      legacyServiceRoleKey: "legacy_service_role",
    }),
    {
      url: "https://integration.supabase.co",
      secretKey: "current_secret",
    },
  );
  assert.deepEqual(
    resolveSupabaseAdminConfig({
      nextPublicUrl: "https://current.supabase.co",
      legacyServiceRoleKey: "legacy_service_role",
    }),
    {
      url: "https://current.supabase.co",
      secretKey: "legacy_service_role",
    },
  );
});

test("fails loudly when required public or admin configuration is missing", () => {
  assert.throws(() => resolveSupabaseClientConfig({}), /NEXT_PUBLIC_SUPABASE_URL/);
  assert.throws(
    () => resolveSupabaseAdminConfig({ nextPublicUrl: "https://current.supabase.co" }),
    /SUPABASE_SECRET_KEY/,
  );
});
