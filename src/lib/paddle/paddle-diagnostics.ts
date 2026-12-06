import "server-only";

import { randomUUID } from "node:crypto";
import {
  ApiError,
  Price,
  SDK_VERSION,
  Transaction,
  TransactionPreview,
  type IPriceResponse,
  type ITransactionPreviewResponse,
  type ITransactionResponse,
} from "@paddle/paddle-node-sdk";
import {
  extractPaddleRequestId,
  sanitizePaddleDiagnosticText,
  sanitizePaddleValidationErrors,
  summarizePaddleApiRoot,
  type PaddleTransactionLocation,
} from "@/lib/paddle/paddle-diagnostics-core";

export type PaddleCheckoutDiagnosticStage =
  | "price_lookup"
  | "transaction_preview"
  | "transaction_create";

const PADDLE_API_ROOT = "https://api.paddle.com";
const DIAGNOSTICS_ENV = "PADDLE_API_DIAGNOSTICS";

interface PaddleResponse<T> {
  data: T;
  meta?: { request_id?: string };
}

interface PaddleErrorResponse {
  error: {
    type: string;
    code: string;
    detail: string;
    documentation_url: string;
    errors?: { field: string; message: string }[];
  };
  meta?: { request_id?: string };
}

class PaddleDiagnosticApiError extends ApiError {
  readonly requestId: string | null;

  constructor(
    error: PaddleErrorResponse["error"],
    status: number,
    requestId: string | null,
    retryAfter: number | null,
  ) {
    super(error, retryAfter, status);
    this.requestId = requestId;
  }
}

function isDiagnosticsEnabled(): boolean {
  return process.env[DIAGNOSTICS_ENV] === "true";
}

function readApiKey(): string {
  const apiKey = process.env.PADDLE_API_KEY?.trim();
  if (!apiKey) throw new Error("PADDLE_API_KEY is not configured.");
  return apiKey;
}

function getRequestId(error: ApiError): string | null {
  if (error instanceof PaddleDiagnosticApiError) return error.requestId;
  return null;
}

function parseErrorResponse(value: unknown): PaddleErrorResponse | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const error = (value as Record<string, unknown>).error;
  if (!error || typeof error !== "object" || Array.isArray(error)) return null;
  const fields = error as Record<string, unknown>;
  if (
    typeof fields.type !== "string" ||
    typeof fields.code !== "string" ||
    typeof fields.detail !== "string"
  ) {
    return null;
  }

  const errors = Array.isArray(fields.errors)
    ? fields.errors.filter(
        (field): field is { field: string; message: string } =>
          Boolean(
            field &&
              typeof field === "object" &&
              !Array.isArray(field) &&
              typeof (field as Record<string, unknown>).field === "string" &&
              typeof (field as Record<string, unknown>).message === "string",
          ),
      )
    : undefined;
  const meta = (value as Record<string, unknown>).meta;
  const requestId =
    meta && typeof meta === "object" && !Array.isArray(meta)
      ? (meta as Record<string, unknown>).request_id
      : undefined;

  return {
    error: {
      type: fields.type,
      code: fields.code,
      detail: fields.detail,
      documentation_url:
        typeof fields.documentation_url === "string"
          ? fields.documentation_url
          : "",
      ...(errors ? { errors } : {}),
    },
    ...(typeof requestId === "string" ? { meta: { request_id: requestId } } : {}),
  };
}

async function parseResponse<T>(
  response: Response,
  path: string,
): Promise<PaddleResponse<T>> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`Paddle diagnostics received an invalid response for ${path}.`);
  }

  if (!response.ok) {
    const errorResponse = parseErrorResponse(payload);
    if (errorResponse) {
      const retryAfterHeader = response.headers.get("Retry-After");
      const retryAfter = retryAfterHeader
        ? Number.parseInt(retryAfterHeader, 10)
        : null;
      throw new PaddleDiagnosticApiError(
        errorResponse.error,
        response.status,
        extractPaddleRequestId(errorResponse),
        retryAfter !== null && Number.isFinite(retryAfter) ? retryAfter : null,
      );
    }
    throw new Error(`Paddle diagnostics request to ${path} failed with HTTP ${response.status}.`);
  }

  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload) ||
    !("data" in payload)
  ) {
    throw new Error(`Paddle diagnostics received an invalid response for ${path}.`);
  }
  return payload as PaddleResponse<T>;
}

async function paddleApiRequest<T>(
  method: "GET" | "POST",
  path: string,
  body?: Record<string, unknown>,
): Promise<PaddleResponse<T>> {
  const apiKey = readApiKey();
  const response = await fetch(`${PADDLE_API_ROOT}${path}`, {
    method,
    headers: {
      Authorization: `bearer ${apiKey}`,
      "Content-Type": "application/json",
      "user-agent": `PaddleSDK/node ${SDK_VERSION}`,
      "X-Transaction-ID": randomUUID(),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  return parseResponse<T>(response, path);
}

let apiRootDiagnostic: Promise<void> | null = null;

async function logPaddleApiRoot(): Promise<void> {
  try {
    const response = await paddleApiRequest<unknown>("GET", "/");
    const summary = summarizePaddleApiRoot(response);
    if (!summary) {
      console.warn("Paddle API root diagnostics returned an invalid response.");
      return;
    }
    console.info("Paddle API root diagnostics:", summary);
  } catch (error) {
    if (error instanceof ApiError) {
      console.warn("Paddle API root diagnostics failed:", {
        status: error.status,
        error_code: error.code,
        detail: sanitizePaddleDiagnosticText(
          error.detail,
          process.env.PADDLE_API_KEY,
        ),
        request_id: getRequestId(error),
        validation_errors: sanitizePaddleValidationErrors(
          error.errors,
          error.code,
          process.env.PADDLE_API_KEY,
        ),
      });
      return;
    }
    console.warn("Paddle API root diagnostics failed.");
  }
}

export function startPaddleApiRootDiagnostics(): void {
  if (!isDiagnosticsEnabled() || apiRootDiagnostic) return;
  apiRootDiagnostic = logPaddleApiRoot();
}

export async function runPaddleCheckoutDiagnosticStage<T>(
  stage: PaddleCheckoutDiagnosticStage,
  sdkCall: () => Promise<T>,
  diagnosticCall: () => Promise<T>,
): Promise<T> {
  if (!isDiagnosticsEnabled()) return sdkCall();

  console.info("Paddle checkout stage started:", stage);
  try {
    const result = await diagnosticCall();
    console.info("Paddle checkout stage completed:", stage);
    return result;
  } catch (error) {
    if (error instanceof ApiError) {
      console.error("Paddle checkout API diagnostic failed:", {
        stage,
        status: error.status,
        error_code: error.code,
        detail: sanitizePaddleDiagnosticText(
          error.detail,
          process.env.PADDLE_API_KEY,
        ),
        request_id: getRequestId(error),
        validation_errors: sanitizePaddleValidationErrors(
          error.errors,
          error.code,
          process.env.PADDLE_API_KEY,
        ),
      });
    } else {
      console.error("Paddle checkout stage failed:", {
        stage,
        error_type: error instanceof Error ? error.name : "unknown",
      });
    }
    throw error;
  }
}

export async function getDiagnosticPaddlePrice(
  priceId: string,
): Promise<Price> {
  const response = await paddleApiRequest<IPriceResponse>(
    "GET",
    `/prices/${encodeURIComponent(priceId)}`,
  );
  return new Price(response.data);
}

export async function previewDiagnosticPaddleTransaction(input: {
  priceId: string;
  location: PaddleTransactionLocation;
}): Promise<TransactionPreview> {
  const locationPayload =
    input.location.address
      ? { address: { country_code: input.location.address.countryCode } }
      : input.location.customerIpAddress
        ? { customer_ip_address: input.location.customerIpAddress }
        : {};
  const response = await paddleApiRequest<ITransactionPreviewResponse>(
    "POST",
    "/transactions/preview",
    {
      items: [{ price_id: input.priceId, quantity: 1 }],
      ...locationPayload,
    },
  );
  return new TransactionPreview(response.data);
}

export async function createDiagnosticPaddleTransaction(input: {
  priceId: string;
  currencyCode: string;
  userId: string;
  userEmail: string;
  identitySignature: string;
}): Promise<Transaction> {
  const response = await paddleApiRequest<ITransactionResponse>(
    "POST",
    "/transactions",
    {
      items: [{ price_id: input.priceId, quantity: 1 }],
      currency_code: input.currencyCode,
      custom_data: {
        userId: input.userId,
        userEmail: input.userEmail,
        identitySignature: input.identitySignature,
      },
    },
  );
  return new Transaction(response.data);
}
