import { isIP } from "node:net";

export interface PaddleApiRootSummary {
  environment: string | null;
  authType: string | null;
  permissions: string[];
  requestId: string | null;
}

export type PaddleTransactionLocation =
  | { address: { countryCode: string }; customerIpAddress?: never }
  | { customerIpAddress: string; address?: never }
  | Record<string, never>;

export interface PaddleValidationErrorLog {
  field: string;
  code: string;
  message: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

export function resolvePaddleTransactionLocation(
  countryCode: string | null | undefined,
  customerIpAddress: string | null | undefined,
): PaddleTransactionLocation {
  if (
    countryCode &&
    /^[A-Z]{2}$/.test(countryCode) &&
    countryCode !== "XX"
  ) {
    return { address: { countryCode } };
  }
  if (customerIpAddress && isIP(customerIpAddress) !== 0) {
    return { customerIpAddress };
  }
  return {};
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
    .slice(0, 1000)
    .replace(/\bBearer\s+[^\s,;]+/gi, "Bearer [REDACTED]")
    .replace(/\bpdl_(?:live|sdbx)_apikey_[A-Za-z0-9_-]+/gi, "[REDACTED_API_KEY]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[REDACTED_EMAIL]")
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "[REDACTED_IP]")
    .replace(
      /\b(?:pri|pro|ctm|add|txn|sub|biz|dsc|txnitm)_[A-Za-z0-9_-]+\b/gi,
      "[REDACTED_PADDLE_ID]",
    )
    .replace(/\b(?:\d[ -]*?){13,19}\b/g, "[REDACTED_PAYMENT_NUMBER]")
    .replace(/(["']).*?\1/g, "[REDACTED_VALUE]")
    .slice(0, 400);
}

export function sanitizePaddleValidationErrors(
  errors:
    | readonly { field: string; message: string }[]
    | null
    | undefined,
  code: string,
  secret?: string,
): PaddleValidationErrorLog[] {
  if (!errors) return [];

  const safeCode = /^[a-z][a-z0-9_]{0,79}$/.test(code)
    ? code
    : "unknown";
  return errors.slice(0, 20).map(({ field, message }) => ({
    field: /^[a-zA-Z0-9_.[\]-]{1,120}$/.test(field)
      ? field
      : "[invalid-field]",
    code: safeCode,
    message: sanitizePaddleDiagnosticText(message, secret),
  }));
}
