import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { Environment, Paddle } from "@paddle/paddle-node-sdk";
import { hasValidPaddleWebhookEnvelope } from "./webhook-envelope.ts";

const localSecret = "local-only-paddle-webhook-secret";
const paddle = new Paddle("not-a-real-api-key", {
  environment: Environment.production,
});

function makePayload(eventType, data = {}) {
  return {
    event_id: `evt_local_${eventType.replaceAll(".", "_")}`,
    event_type: eventType,
    occurred_at: new Date().toISOString(),
    data,
  };
}

function dataFor(eventType) {
  if (eventType.startsWith("transaction.")) {
    return {
      id: "txn_local_test",
      status: eventType.endsWith("completed") ? "completed" : "ready",
      customer_id: "ctm_local_test",
      subscription_id: "sub_local_test",
      currency_code: "USD",
      items: [],
      payments: [],
      details: {
        tax_rates_used: [],
        line_items: [],
        totals: { total: "0" },
      },
    };
  }

  if (eventType.startsWith("subscription.")) {
    return {
      id: "sub_local_test",
      status: "active",
      customer_id: "ctm_local_test",
      currency_code: "USD",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      billing_cycle: { interval: "month", frequency: 1 },
      items: [],
    };
  }

  return {
    id: "ctm_local_test",
    email: "local-test@example.invalid",
    status: "active",
  };
}

function sign(rawBody, timestamp = Math.floor(Date.now() / 1000), secret = localSecret) {
  const digest = createHmac("sha256", secret)
    .update(`${timestamp}:${rawBody}`)
    .digest("hex");
  return `ts=${timestamp};h1=${digest}`;
}

async function unmarshal(payload, signature = undefined) {
  const rawBody = typeof payload === "string" ? payload : JSON.stringify(payload);
  return paddle.webhooks.unmarshal(
    rawBody,
    localSecret,
    signature ?? sign(rawBody),
  );
}

test("validates Paddle's timestamped HMAC format with the exact raw body", async () => {
  const payload = makePayload(
    "transaction.completed",
    dataFor("transaction.completed"),
  );
  const rawBody = JSON.stringify(payload);
  const event = await unmarshal(rawBody, sign(rawBody));

  assert.equal(event.eventType, "transaction.completed");
  assert.equal(hasValidPaddleWebhookEnvelope(event), true);
  await assert.rejects(unmarshal(`${rawBody} `, sign(rawBody)));
});

test("rejects invalid signatures, malformed JSON, and stale signatures", async () => {
  const payload = makePayload(
    "transaction.completed",
    dataFor("transaction.completed"),
  );
  const rawBody = JSON.stringify(payload);
  const timestamp = Math.floor(Date.now() / 1000);

  await assert.rejects(
    unmarshal(payload, `ts=${timestamp};h1=${"0".repeat(64)}`),
    /signature verification failed/i,
  );
  await assert.rejects(unmarshal("{"));
  await assert.rejects(
    unmarshal(payload, sign(rawBody, timestamp - 10)),
    /signature verification failed/i,
  );
});

test("rejects signed payloads missing required envelope fields", async () => {
  const missingType = await unmarshal({
    event_id: "evt_missing_type",
    occurred_at: new Date().toISOString(),
    data: {},
  });
  assert.equal(hasValidPaddleWebhookEnvelope(missingType), false);

  const missingId = await unmarshal({
    event_type: "future.event",
    occurred_at: new Date().toISOString(),
    data: {},
  });
  assert.equal(hasValidPaddleWebhookEnvelope(missingId), false);

  const missingOccurredAt = await unmarshal({
    event_id: "evt_missing_occurred_at",
    event_type: "future.event",
    data: {},
  });
  assert.equal(hasValidPaddleWebhookEnvelope(missingOccurredAt), false);

  const missingData = await unmarshal({
    event_id: "evt_missing_data",
    event_type: "future.event",
    occurred_at: new Date().toISOString(),
  });
  assert.equal(hasValidPaddleWebhookEnvelope(missingData), false);
});

test("parses every subscribed transaction and subscription event with fake payloads", async () => {
  const eventTypes = [
    "transaction.created",
    "transaction.billed",
    "transaction.updated",
    "transaction.ready",
    "transaction.paid",
    "transaction.completed",
    "transaction.past_due",
    "transaction.payment_failed",
    "transaction.canceled",
    "transaction.revised",
    "subscription.activated",
    "subscription.canceled",
    "subscription.created",
    "subscription.imported",
    "subscription.past_due",
    "subscription.paused",
    "subscription.resumed",
    "subscription.trialing",
    "subscription.updated",
    "customer.created",
    "customer.imported",
    "customer.updated",
  ];

  for (const eventType of eventTypes) {
    const event = await unmarshal(makePayload(eventType, dataFor(eventType)));
    assert.equal(event.eventType, eventType);
    assert.equal(hasValidPaddleWebhookEnvelope(event), true);
  }
});

test("keeps a well-formed unknown event distinguishable for the no-op handler", async () => {
  const event = await unmarshal(makePayload("future.event", {}));

  assert.equal(event.eventType, "future.event");
  assert.equal(hasValidPaddleWebhookEnvelope(event), true);
});
