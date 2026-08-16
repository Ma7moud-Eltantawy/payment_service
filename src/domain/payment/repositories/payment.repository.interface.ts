import { Payment } from '../entities/payment.entity';
import { BaseDomainEvent } from '../events/base-domain-event';
import { PaymentStatus } from '../enums/payment-status.enum';

export interface IPaymentRepository {
  findById(id: string): Promise<Payment | null>;
  findByIdempotencyKey(key: string): Promise<Payment | null>;
  findByProviderPaymentId(providerPaymentId: string): Promise<Payment | null>;
  findByOrderId(orderId: string): Promise<Payment[]>;
  findByStatus(status: PaymentStatus[], limit?: number): Promise<Payment[]>;
  save(payment: Payment, outboxEvents?: BaseDomainEvent[]): Promise<Payment>;
  saveWebhookEvent(eventData: {
    provider: string;
    externalEventId: string;
    eventType: string;
    paymentId?: string;
    payload: Record<string, unknown>;
  }): Promise<{ id: string; isDuplicate: boolean }>;
  updateWebhookEventStatus(id: string, status: 'PROCESSED' | 'FAILED' | 'SKIPPED', errorMessage?: string): Promise<void>;
  isEventProcessed(eventId: string, consumerName: string): Promise<boolean>;
  markEventProcessed(eventId: string, consumerName: string): Promise<void>;
}
