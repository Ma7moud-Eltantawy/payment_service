export interface WebhookHeaderData {
  signature?: string;
  provider: string;
}

export interface WebhookPayloadDTO {
  id: string; // Moyasar event ID or transaction ID
  type: string; // event type e.g. payment.paid, payment.failed
  data: Record<string, unknown>;
  secret?: string;
}
