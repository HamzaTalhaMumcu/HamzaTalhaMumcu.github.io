import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

export type PaddleCheckoutIdentity = {
  userId: string;
  email: string;
};

function signingSecret() {
  const secret = process.env.PADDLE_CHECKOUT_SIGNING_SECRET?.trim();
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error("PADDLE_CHECKOUT_SIGNING_SECRET must contain at least 32 bytes.");
  }
  return secret;
}

function signatureFor(userId: string, email: string) {
  return createHmac("sha256", signingSecret())
    .update(`${userId}\n${email.trim().toLowerCase()}`)
    .digest("hex");
}

export function signPaddleCheckoutIdentity(userId: string, email: string) {
  return signatureFor(userId, email);
}

export function verifyPaddleCheckoutIdentity(value: unknown): PaddleCheckoutIdentity | null {
  if (!value || typeof value !== "object") return null;

  const customData = value as Record<string, unknown>;
  const userId = customData.userId;
  const email = customData.userEmail;
  const signature = customData.identitySignature;
  if (
    typeof userId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId) ||
    typeof email !== "string" ||
    !email.includes("@") ||
    typeof signature !== "string" ||
    !/^[0-9a-f]{64}$/i.test(signature)
  ) {
    return null;
  }

  const expected = Buffer.from(signatureFor(userId, email), "hex");
  const actual = Buffer.from(signature, "hex");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return null;
  }

  return { userId, email: email.trim().toLowerCase() };
}