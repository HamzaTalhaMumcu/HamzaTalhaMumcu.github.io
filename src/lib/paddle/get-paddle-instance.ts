import "server-only";

import { Environment, Paddle } from "@paddle/paddle-node-sdk";

function requiredEnv(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not configured.`);
  return value;
}

let paddle: Paddle | null = null;

export function getPaddleInstance() {
  if (paddle) return paddle;

  const environment = requiredEnv("NEXT_PUBLIC_PADDLE_ENV");
  if (environment !== "production") {
    throw new Error('NEXT_PUBLIC_PADDLE_ENV must be exactly "production".');
  }

  paddle = new Paddle(requiredEnv("PADDLE_API_KEY"), {
    environment: Environment.production,
  });
  return paddle;
}
