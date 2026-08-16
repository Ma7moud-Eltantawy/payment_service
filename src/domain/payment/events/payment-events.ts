import { BaseDomainEvent } from './base-domain-event';

export class PaymentCreatedEvent extends BaseDomainEvent {
  public readonly eventType = 'PaymentCreated';

  constructor(
    public readonly aggregateId: string, // paymentId
    public readonly orderId: string,
    public readonly customerId: string,
    public readonly amount: number,
    public readonly currency: string,
    public readonly provider: string,
    public readonly idempotencyKey: string,
    eventId?: string,
    occurredAt?: Date
  ) {
    super(eventId, occurredAt);
  }
}

export class PaymentPaidEvent extends BaseDomainEvent {
  public readonly eventType = 'PaymentPaid';

  constructor(
    public readonly aggregateId: string,
    public readonly orderId: string,
    public readonly customerId: string,
    public readonly amount: number,
    public readonly currency: string,
    public readonly providerPaymentId: string,
    public readonly provider: string,
    eventId?: string,
    occurredAt?: Date
  ) {
    super(eventId, occurredAt);
  }
}

export class PaymentFailedEvent extends BaseDomainEvent {
  public readonly eventType = 'PaymentFailed';

  constructor(
    public readonly aggregateId: string,
    public readonly orderId: string,
    public readonly customerId: string,
    public readonly reason: string,
    public readonly provider: string,
    eventId?: string,
    occurredAt?: Date
  ) {
    super(eventId, occurredAt);
  }
}

export class PaymentRefundedEvent extends BaseDomainEvent {
  public readonly eventType = 'PaymentRefunded';

  constructor(
    public readonly aggregateId: string,
    public readonly refundId: string,
    public readonly orderId: string,
    public readonly amount: number,
    public readonly currency: string,
    public readonly isFullRefund: boolean,
    public readonly providerRefundId?: string,
    eventId?: string,
    occurredAt?: Date
  ) {
    super(eventId, occurredAt);
  }
}

export class PaymentAuthorizedEvent extends BaseDomainEvent {
  public readonly eventType = 'PaymentAuthorized';

  constructor(
    public readonly aggregateId: string,
    public readonly orderId: string,
    public readonly providerPaymentId: string,
    public readonly amount: number,
    public readonly currency: string,
    eventId?: string,
    occurredAt?: Date
  ) {
    super(eventId, occurredAt);
  }
}

export class PaymentCapturedEvent extends BaseDomainEvent {
  public readonly eventType = 'PaymentCaptured';

  constructor(
    public readonly aggregateId: string,
    public readonly orderId: string,
    public readonly providerPaymentId: string,
    public readonly amount: number,
    public readonly currency: string,
    eventId?: string,
    occurredAt?: Date
  ) {
    super(eventId, occurredAt);
  }
}

export class PaymentVoidedEvent extends BaseDomainEvent {
  public readonly eventType = 'PaymentVoided';

  constructor(
    public readonly aggregateId: string,
    public readonly orderId: string,
    public readonly providerPaymentId: string,
    eventId?: string,
    occurredAt?: Date
  ) {
    super(eventId, occurredAt);
  }
}

export class PaymentExpiredEvent extends BaseDomainEvent {
  public readonly eventType = 'PaymentExpired';

  constructor(
    public readonly aggregateId: string,
    public readonly orderId: string,
    eventId?: string,
    occurredAt?: Date
  ) {
    super(eventId, occurredAt);
  }
}
