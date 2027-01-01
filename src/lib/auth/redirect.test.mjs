import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeNextPath } from "./redirect.ts";

test("accepts internal paths including query and hash", () => {
  assert.equal(sanitizeNextPath("/pricing"), "/pricing");
  assert.equal(sanitizeNextPath("/projects/abc?tab=ads#top"), "/projects/abc?tab=ads#top");
  assert.equal(sanitizeNextPath("/update-password"), "/update-password");
});

test("rejects external, protocol-relative, backslash, and control-character paths", () => {
  for (const value of [
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/pricing\r\nSet-Cookie: x=1",
    "javascript:alert(1)",
    "dashboard",
    "",
    null,
    undefined,
  ]) {
    assert.equal(sanitizeNextPath(value), "/dashboard");
  }
});

test("rejects auth routes and uses a custom fallback", () => {
  assert.equal(sanitizeNextPath("/login"), "/dashboard");
  assert.equal(sanitizeNextPath("/auth/callback"), "/dashboard");
  assert.equal(sanitizeNextPath("/login?next=/pricing", "/pricing"), "/pricing");
});
