import assert from "node:assert/strict";
import test from "node:test";
import {
  extractPaddleRequestId,
  sanitizePaddleDiagnosticText,
  summarizePaddleApiRoot,
} from "./paddle-diagnostics-core.ts";

test("API root diagnostics whitelist only environment, auth type, permissions, and request id", () => {
  const result = summarizePaddleApiRoot({
    data: {
      api: { environment: "production", documentation_url: "private" },
      caller: {
        auth_type: "api_key",
        account: { id: "acct_private" },
        permissions: ["transaction.write", "price.read", "bearer secret"],
      },
    },
    meta: { request_id: "3f1e6c8a-2b4d-4a90-8c7e-1d2f3a4b5c6d" },
  });

  assert.deepEqual(result, {
    environment: "production",
    authType: "api_key",
    permissions: ["transaction.write", "price.read"],
    requestId: "3f1e6c8a-2b4d-4a90-8c7e-1d2f3a4b5c6d",
  });
});

test("rejects malformed Paddle request ids", () => {
  assert.equal(extractPaddleRequestId({ meta: { request_id: "not-an-id" } }), null);
});

test("redacts keys, authorization values, emails, and long diagnostic details", () => {
  const fakeApiKey = ["pdl", "live", "apikey", "a1b2c3"].join("_");
  const detail = sanitizePaddleDiagnosticText(
    `Key=${fakeApiKey} Bearer opaque-token user@example.com`,
    "opaque-token",
  );
  assert.equal(
    detail,
    "Key=[REDACTED_API_KEY] Bearer [REDACTED] [REDACTED_EMAIL]",
  );
  assert.equal(sanitizePaddleDiagnosticText("x".repeat(500)), "x".repeat(400));
});
