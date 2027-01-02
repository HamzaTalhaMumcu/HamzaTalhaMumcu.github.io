import { NextResponse } from "next/server";
import { getPaddleInstance } from "@/lib/paddle/get-paddle-instance";
import { processPaddleEvent } from "@/lib/paddle/process-webhook";
import { hasValidPaddleWebhookEnvelope } from "@/lib/paddle/webhook-envelope";

function requiredEnv(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not configured.`);
  return value;
}

export async function POST(request: Request) {
  const signature = request.headers.get("paddle-signature");
  const rawBody = await request.text();
  if (!signature || !rawBody) {
    return NextResponse.json(
      { error: "Missing Paddle signature or body." },
      { status: 400 },
    );
  }

  try {
    const paddle = getPaddleInstance();
    const event = await paddle.webhooks.unmarshal(
      rawBody,
      requiredEnv("PADDLE_NOTIFICATION_WEBHOOK_SECRET"),
      signature,
    );
    if (!hasValidPaddleWebhookEnvelope(event)) {
      throw new Error("Invalid Paddle webhook event envelope.");
    }
    await processPaddleEvent(event);
    return NextResponse.json({ received: true });
  } catch (error) {
    if (error instanceof Error) {
      console.error("Paddle webhook verification or handling failed:", error.name);
    } else {
      console.error("Paddle webhook verification or handling failed.");
    }
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
