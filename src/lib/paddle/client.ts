"use client";

import {
  initializePaddle,
  type Environments,
  type Paddle,
  type PaddleEventData,
} from "@paddle/paddle-js";

type PaddleEventListener = (event: PaddleEventData) => void;

const listeners = new Set<PaddleEventListener>();
let paddlePromise: Promise<Paddle | null> | null = null;
let paddleConfigKey = "";

export function subscribePaddleEvents(listener: PaddleEventListener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function initializePaddleClient(options: {
  token: string;
  environment: string;
}): Promise<Paddle | null> {
  if (options.environment !== "production" && options.environment !== "sandbox") {
    return Promise.resolve(null);
  }
  const environment: Environments = options.environment;
  const configKey = `${environment}:${options.token}`;

  if (paddlePromise && paddleConfigKey === configKey) {
    return paddlePromise;
  }

  paddleConfigKey = configKey;
  paddlePromise = initializePaddle({
    token: options.token,
    environment,
    checkout: {
      settings: {
        displayMode: "overlay",
      },
    },
    eventCallback: (event) => {
      listeners.forEach((listener) => listener(event));
    },
  })
    .then((instance) => {
      if (!instance && paddleConfigKey === configKey) {
        paddlePromise = null;
        paddleConfigKey = "";
      }
      return instance ?? null;
    })
    .catch((error: unknown) => {
      console.error(
        "Paddle.js initialization failed:",
        error instanceof Error ? error.name : "unknown_error",
      );
      if (paddleConfigKey === configKey) {
        paddlePromise = null;
        paddleConfigKey = "";
      }
      return null;
    });

  return paddlePromise;
}
