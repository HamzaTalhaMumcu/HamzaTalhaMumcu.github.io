function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function hasValidPaddleWebhookEnvelope(event: unknown): boolean {
  if (!isRecord(event) || !isRecord(event.data)) return false;

  return (
    typeof event.eventId === "string" &&
    event.eventId.trim().length > 0 &&
    typeof event.eventType === "string" &&
    event.eventType.trim().length > 0 &&
    typeof event.occurredAt === "string" &&
    Number.isFinite(Date.parse(event.occurredAt))
  );
}
