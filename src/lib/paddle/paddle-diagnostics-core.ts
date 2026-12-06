export interface PaddleApiRootSummary {
  environment: string | null;
  authType: string | null;
  permissions: string[];
  requestId: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

export function extractPaddleRequestId(value: unknown): string | null {
  if (!isRecord(value) || !isRecord(value.meta)) return null;
  const requestId = value.meta.request_id;
  return typeof requestId === "string" &&
    /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(requestId)
    ? requestId
    : null;
}

export function summarizePaddleApiRoot(
  value: unknown,
): PaddleApiRootSummary | null {
  if (!isRecord(value) || !isRecord(value.data)) return null;
  const api = isRecord(value.data.api) ? value.data.api : null;
  const caller = isRecord(value.data.caller) ? value.data.caller : null;
  if (!api || !caller) return null;

  const permissions = Array.isArray(caller.permissions)
    ? caller.permissions.filter(
        (permission): permission is string =>
          typeof permission === "string" &&
          /^[a-z][a-z0-9_.-]{0,79}$/.test(permission),
      )
    : [];
  return {
    environment:
      typeof api.environment === "string" &&
      /^[a-z][a-z0-9_-]{0,39}$/.test(api.environment)
        ? api.environment
        : null,
    authType:
      typeof caller.auth_type === "string" &&
      /^[a-z][a-z0-9_-]{0,39}$/.test(caller.auth_type)
        ? caller.auth_type
        : null,
    permissions: permissions.slice(0, 100),
    requestId: extractPaddleRequestId(value),
  };
}

export function sanitizePaddleDiagnosticText(
  value: string,
  secret?: string,
): string {
  let safeValue = value;
  if (secret && secret.length >= 8) {
    safeValue = safeValue.split(secret).join("[REDACTED]");
  }
  return safeValue
    .replace(/\bBearer\s+[^\s,;]+/gi, "Bearer [REDACTED]")
    .replace(/\bpdl_(?:live|sdbx)_apikey_[A-Za-z0-9_-]+/gi, "[REDACTED_API_KEY]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[REDACTED_EMAIL]")
    .slice(0, 400);
}
