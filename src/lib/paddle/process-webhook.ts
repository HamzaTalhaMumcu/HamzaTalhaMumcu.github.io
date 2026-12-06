import "server-only";

import {
  EventName,
  type CustomerCreatedEvent,
  type CustomerUpdatedEvent,
  type EventEntity,
  type SubscriptionActivatedEvent,
  type SubscriptionCanceledEvent,
  type SubscriptionCreatedEvent,
  type SubscriptionPausedEvent,
  type SubscriptionPastDueEvent,
  type SubscriptionResumedEvent,
  type SubscriptionTrialingEvent,
  type SubscriptionUpdatedEvent,
  type TransactionCompletedEvent,
  type TransactionPastDueEvent,
  type TransactionPaymentFailedEvent,
} from "@paddle/paddle-node-sdk";
import { paddleTiers } from "@/lib/billing/paddle-tiers";
import { resolveConfiguredSubscriptionTier } from "@/lib/billing/paddle-checkout-validation";
import { createAdminClient } from "@/lib/supabase/server-internal";
import { verifyPaddleCheckoutIdentity } from "@/lib/paddle/identity";

type SubscriptionEvent =
  | SubscriptionActivatedEvent
  | SubscriptionCreatedEvent
  | SubscriptionUpdatedEvent
  | SubscriptionCanceledEvent
  | SubscriptionPausedEvent
  | SubscriptionPastDueEvent
  | SubscriptionResumedEvent
  | SubscriptionTrialingEvent;
type CustomerEvent = CustomerCreatedEvent | CustomerUpdatedEvent;
type TransactionEvent =
  | TransactionCompletedEvent
  | TransactionPastDueEvent
  | TransactionPaymentFailedEvent;

async function markProcessed(eventId: string) {
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("processed_webhooks")
    .upsert({ event_id: eventId }, { onConflict: "event_id", ignoreDuplicates: true });
  if (error) throw error;
}

export async function processPaddleEvent(event: EventEntity) {
  console.info("Paddle webhook received:", {
    eventType: event.eventType,
    eventId: event.eventId,
  });

  const supabase = createAdminClient();
  const { data: seen, error: seenError } = await supabase
    .from("processed_webhooks")
    .select("event_id")
    .eq("event_id", event.eventId)
    .maybeSingle();
  if (seenError) throw seenError;
  if (seen) return;

  switch (event.eventType) {
    case EventName.SubscriptionCreated:
    case EventName.SubscriptionUpdated:
    case EventName.SubscriptionCanceled:
    case EventName.SubscriptionActivated:
    case EventName.SubscriptionPaused:
    case EventName.SubscriptionPastDue:
    case EventName.SubscriptionResumed:
    case EventName.SubscriptionTrialing:
      await handleSubscription(event);
      break;
    case EventName.CustomerCreated:
    case EventName.CustomerUpdated:
      await handleCustomer(event);
      break;
    case EventName.TransactionCompleted:
    case EventName.TransactionPastDue:
    case EventName.TransactionPaymentFailed:
      await handleTransaction(event);
      break;
    default:
      return;
  }

  await markProcessed(event.eventId);
}

async function handleCustomer(event: CustomerEvent) {
  const supabase = createAdminClient();
  const identity = verifyPaddleCheckoutIdentity(event.data.customData);
  const userId = identity?.userId ?? null;
  const { error } = await supabase.rpc("upsert_paddle_customer", {
    p_customer_id: event.data.id,
    p_user_id: userId,
    p_email: event.data.email,
    p_last_event_at: event.occurredAt,
  });
  if (error) throw error;
}

async function handleSubscription(event: SubscriptionEvent) {
  const tier = resolveConfiguredSubscriptionTier(event.data.items, paddleTiers);
  if (!tier) {
    throw new Error(
      "Paddle subscription items do not match a configured product and price.",
    );
  }

  const supabase = createAdminClient();
  const identity = verifyPaddleCheckoutIdentity(event.data.customData);
  let userId = identity?.userId ?? null;
  if (identity) {
    const { error: customerError } = await supabase.rpc("upsert_paddle_customer", {
      p_customer_id: event.data.customerId,
      p_user_id: identity.userId,
      p_email: identity.email,
      p_last_event_at: event.occurredAt,
    });
    if (customerError) throw customerError;
  } else {
    const { data: customer, error: customerError } = await supabase
      .from("customers")
      .select("user_id")
      .eq("customer_id", event.data.customerId)
      .maybeSingle();
    if (customerError) throw customerError;
    userId = customer?.user_id ?? null;
    if (!userId) {
      throw new Error("Paddle subscription has no verified account association.");
    }
  }

  const { error } = await supabase.rpc("upsert_paddle_subscription", {
    p_subscription_id: event.data.id,
    p_user_id: userId,
    p_customer_id: event.data.customerId,
    p_status: event.data.status,
    p_plan_id: tier.tier.key,
    p_price_id: tier.priceId,
    p_product_id: tier.tier.productId,
    p_scheduled_change_action: event.data.scheduledChange?.action ?? null,
    p_scheduled_change_effective_at:
      event.data.scheduledChange?.effectiveAt ?? null,
    p_paddle_created_at: event.data.createdAt,
    p_paddle_items: event.data.items,
    p_last_event_at: event.occurredAt,
  });
  if (error) throw error;
}

async function handleTransaction(event: TransactionEvent) {
  const supabase = createAdminClient();
  const subscriptionId = event.data.subscriptionId ?? null;

  const { error } = await supabase.rpc("upsert_paddle_transaction", {
    p_transaction_id: event.data.id,
    p_customer_id: event.data.customerId ?? "",
    p_subscription_id: subscriptionId,
    p_status: event.data.status,
    p_currency_code: event.data.currencyCode ?? "",
    p_total: event.data.details?.totals?.total ?? "",
    p_last_event_at: event.occurredAt,
  });
  if (error) throw error;
}
