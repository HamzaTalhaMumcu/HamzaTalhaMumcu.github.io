import "server-only";

import {
  EventName,
  type CustomerCreatedEvent,
  type CustomerImportedEvent,
  type CustomerUpdatedEvent,
  type EventEntity,
  type SubscriptionActivatedEvent,
  type SubscriptionCanceledEvent,
  type SubscriptionCreatedEvent,
  type SubscriptionImportedEvent,
  type SubscriptionPausedEvent,
  type SubscriptionPastDueEvent,
  type SubscriptionResumedEvent,
  type SubscriptionTrialingEvent,
  type SubscriptionUpdatedEvent,
  type TransactionBilledEvent,
  type TransactionCanceledEvent,
  type TransactionCompletedEvent,
  type TransactionCreatedEvent,
  type TransactionPaidEvent,
  type TransactionPastDueEvent,
  type TransactionPaymentFailedEvent,
  type TransactionReadyEvent,
  type TransactionRevisedEvent,
  type TransactionUpdatedEvent,
} from "@paddle/paddle-node-sdk";
import { paddleTiers } from "@/lib/billing/paddle-tiers";
import { resolveConfiguredSubscriptionTier } from "@/lib/billing/paddle-checkout-validation";
import { createAdminClient } from "@/lib/supabase/server-internal";
import { verifyPaddleCheckoutIdentity } from "@/lib/paddle/identity";

type SubscriptionEvent =
  | SubscriptionActivatedEvent
  | SubscriptionCreatedEvent
  | SubscriptionImportedEvent
  | SubscriptionUpdatedEvent
  | SubscriptionCanceledEvent
  | SubscriptionPausedEvent
  | SubscriptionPastDueEvent
  | SubscriptionResumedEvent
  | SubscriptionTrialingEvent;
type CustomerEvent =
  | CustomerCreatedEvent
  | CustomerImportedEvent
  | CustomerUpdatedEvent;
type TransactionEvent =
  | TransactionBilledEvent
  | TransactionCanceledEvent
  | TransactionCompletedEvent
  | TransactionCreatedEvent
  | TransactionPaidEvent
  | TransactionPastDueEvent
  | TransactionPaymentFailedEvent
  | TransactionReadyEvent
  | TransactionRevisedEvent
  | TransactionUpdatedEvent;

async function claimEvent(eventId: string) {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("claim_processed_webhook", {
    p_event_id: eventId,
  });
  if (error) throw error;
  const claim = data?.[0];
  if (!claim) throw new Error("Paddle webhook claim returned no result.");
  return claim;
}

async function completeEvent(eventId: string, claimToken: string) {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("complete_processed_webhook", {
    p_event_id: eventId,
    p_claim_token: claimToken,
  });
  if (error) throw error;
  return data;
}

async function releaseEvent(eventId: string, claimToken: string) {
  const supabase = createAdminClient();
  const { error } = await supabase.rpc("release_processed_webhook", {
    p_event_id: eventId,
    p_claim_token: claimToken,
  });
  if (error) {
    console.error("Could not release Paddle webhook claim:", error.code ?? "unknown_error");
  }
}

export async function processPaddleEvent(event: EventEntity) {
  console.info("Paddle webhook received:", {
    eventType: event.eventType,
    eventId: event.eventId,
  });

  const claim = await claimEvent(event.eventId);
  if (claim.outcome === "processed") return;
  if (claim.outcome === "busy") {
    throw new Error("Paddle webhook event is already being processed.");
  }
  if (claim.outcome !== "claimed" || !claim.claim_token) {
    throw new Error("Paddle webhook claim is invalid.");
  }

  try {
    switch (event.eventType) {
      case EventName.SubscriptionCreated:
      case EventName.SubscriptionImported:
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
      case EventName.CustomerImported:
      case EventName.CustomerUpdated:
        await handleCustomer(event);
        break;
      case EventName.TransactionCreated:
      case EventName.TransactionBilled:
      case EventName.TransactionUpdated:
      case EventName.TransactionReady:
      case EventName.TransactionPaid:
      case EventName.TransactionCompleted:
      case EventName.TransactionPastDue:
      case EventName.TransactionPaymentFailed:
      case EventName.TransactionCanceled:
      case EventName.TransactionRevised:
        await handleTransaction(event);
        break;
      default:
        break;
    }
    const completed = await completeEvent(event.eventId, claim.claim_token);
    if (!completed) {
      throw new Error("Paddle webhook claim expired before completion.");
    }
  } catch (error) {
    await releaseEvent(event.eventId, claim.claim_token);
    throw error;
  }
}

async function handleCustomer(event: CustomerEvent) {
  const supabase = createAdminClient();
  const identity = verifyPaddleCheckoutIdentity(event.data.customData);
  const { error } = await supabase.rpc("upsert_paddle_customer", {
    p_customer_id: event.data.id,
    p_user_id: identity?.userId ?? null,
    p_email: event.data.email,
    p_last_event_at: event.occurredAt,
  });
  if (error) throw error;
}

async function handleSubscription(event: SubscriptionEvent) {
  const resolved = resolveConfiguredSubscriptionTier(event.data.items, paddleTiers);
  if (!resolved) {
    console.warn("Ignoring Paddle subscription with unconfigured items:", {
      eventId: event.eventId,
      subscriptionId: event.data.id,
    });
    return;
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
      console.warn("Ignoring Paddle subscription without a verified customer binding:", {
        eventId: event.eventId,
        subscriptionId: event.data.id,
      });
      return;
    }
  }

  const { error } = await supabase.rpc("upsert_paddle_subscription", {
    p_subscription_id: event.data.id,
    p_user_id: userId,
    p_customer_id: event.data.customerId,
    p_status: event.data.status,
    p_plan_id: resolved.tier.key,
    p_price_id: resolved.priceId,
    p_product_id: resolved.tier.productId,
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
