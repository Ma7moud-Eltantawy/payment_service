import { Money } from '../value-objects/money.vo';
import { IdempotencyKey } from '../value-objects/idempotency-key.vo';
import { PaymentStatusVO } from '../value-objects/payment-status.vo';
import { PaymentStatus } from '../enums/payment-status.enum';
import { PaymentProviderType } from '../enums/payment-provider.enum';
import { BaseDomainEvent } from '../events/base-domain-event';
import { PaymentAttempt } from './payment-attempt.entity';
import { Refund, RefundStatus } from './refund.entity';
import { PaymentTransaction } from './payment-transaction.entity';
import { TransactionType } from '../enums/transaction-type.enum';
import { PaymentDomainError } from '../errors/payment-domain.error';
import {
  PaymentCreatedEvent,
  PaymentPaidEvent,
  PaymentFailedEvent,
  PaymentAuthorizedEvent,
  PaymentCapturedEvent,
  PaymentVoidedEvent,
  PaymentRefundedEvent,
} from '../events/payment-events';

export interface PaymentProps {
  id?: string;
  orderId: string;
  customerId: string;
  money: Money;
  status?: PaymentStatusVO;
  provider: PaymentProviderType;
  providerPaymentId?: string;
  idempotencyKey: IdempotencyKey;
  description?: string;
  metadata?: Record<string, unknown>;
  attempts?: PaymentAttempt[];
  refunds?: Refund[];
  transactions?: PaymentTransaction[];
  createdAt?: Date;
  updatedAt?: Date;
}

export class Payment {
  public readonly id: string;
  public readonly orderId: string;
  public readonly customerId: string;
  public readonly money: Money;
  private _status: PaymentStatusVO;
  public readonly provider: PaymentProviderType;
  private _providerPaymentId?: string;
  public readonly idempotencyKey: IdempotencyKey;
  public readonly description?: string;
  public readonly metadata?: Record<string, unknown>;
  private _attempts: PaymentAttempt[];
  private _refunds: Refund[];
  private _transactions: PaymentTransaction[];
  private _domainEvents: BaseDomainEvent[] = [];
  public readonly createdAt: Date;
  private _updatedAt: Date;

  constructor(props: PaymentProps) {
    this.id = props.id || crypto.randomUUID();
    this.orderId = props.orderId;
    this.customerId = props.customerId;
    this.money = props.money;
    this._status = props.status || new PaymentStatusVO(PaymentStatus.CREATED);
    this.provider = props.provider;
    this._providerPaymentId = props.providerPaymentId;
    this.idempotencyKey = props.idempotencyKey;
    this.description = props.description;
    this.metadata = props.metadata;
    this._attempts = props.attempts || [];
    this._refunds = props.refunds || [];
    this._transactions = props.transactions || [];
    this.createdAt = props.createdAt || new Date();
    this._updatedAt = props.updatedAt || new Date();

    if (!props.id) {
      this.addDomainEvent(
        new PaymentCreatedEvent(
          this.id,
          this.orderId,
          this.customerId,
          this.money.amount,
          this.money.currency,
          this.provider,
          this.idempotencyKey.value
        )
      );
    }
  }

  public get status(): PaymentStatus {
    return this._status.value;
  }

  public get statusVO(): PaymentStatusVO {
    return this._status;
  }

  public get providerPaymentId(): string | undefined {
    return this._providerPaymentId;
  }

  public get attempts(): ReadonlyArray<PaymentAttempt> {
    return [...this._attempts];
  }

  public get refunds(): ReadonlyArray<Refund> {
    return [...this._refunds];
  }

  public get transactions(): ReadonlyArray<PaymentTransaction> {
    return [...this._transactions];
  }

  public get domainEvents(): ReadonlyArray<BaseDomainEvent> {
    return [...this._domainEvents];
  }

  public get updatedAt(): Date {
    return this._updatedAt;
  }

  public clearDomainEvents(): void {
    this._domainEvents = [];
  }

  private addDomainEvent(event: BaseDomainEvent): void {
    this._domainEvents.push(event);
  }

  public createAttempt(rawResponse?: Record<string, unknown>, providerPaymentId?: string): PaymentAttempt {
    if (providerPaymentId) {
      this._providerPaymentId = providerPaymentId;
    }
    this.transitionState(PaymentStatus.INITIATED);
    const attempt = new PaymentAttempt({
      paymentId: this.id,
      attemptNumber: this._attempts.length + 1,
      provider: this.provider,
      providerPaymentId: this._providerPaymentId,
      status: this.status,
      rawResponse,
    });
    this._attempts.push(attempt);
    this.recordTransaction(TransactionType.INITIATED, this.status);
    return attempt;
  }

  public markAsPending(providerPaymentId?: string): void {
    if (providerPaymentId) this._providerPaymentId = providerPaymentId;
    this.transitionState(PaymentStatus.PENDING);
  }

  public markAsAuthorized(providerPaymentId: string): void {
    this._providerPaymentId = providerPaymentId;
    this.transitionState(PaymentStatus.AUTHORIZED);
    this.recordTransaction(TransactionType.AUTHORIZED, this.status, providerPaymentId);
    this.addDomainEvent(
      new PaymentAuthorizedEvent(
        this.id,
        this.orderId,
        providerPaymentId,
        this.money.amount,
        this.money.currency
      )
    );
  }

  public markAsPaid(providerPaymentId: string): void {
    this._providerPaymentId = providerPaymentId;
    this.transitionState(PaymentStatus.PAID);
    this.recordTransaction(TransactionType.PAID, this.status, providerPaymentId);
    this.addDomainEvent(
      new PaymentPaidEvent(
        this.id,
        this.orderId,
        this.customerId,
        this.money.amount,
        this.money.currency,
        providerPaymentId,
        this.provider
      )
    );
  }

  public markAsCaptured(): void {
    this.transitionState(PaymentStatus.CAPTURED);
    this.recordTransaction(TransactionType.CAPTURED, this.status, this._providerPaymentId);
    this.addDomainEvent(
      new PaymentCapturedEvent(
        this.id,
        this.orderId,
        this._providerPaymentId || '',
        this.money.amount,
        this.money.currency
      )
    );
  }

  public markAsFailed(reason: string): void {
    this.transitionState(PaymentStatus.FAILED);
    this.recordTransaction(TransactionType.FAILED, this.status, this._providerPaymentId, { reason });
    this.addDomainEvent(
      new PaymentFailedEvent(this.id, this.orderId, this.customerId, reason, this.provider)
    );
  }

  public markAsVoided(): void {
    this.transitionState(PaymentStatus.VOIDED);
    this.recordTransaction(TransactionType.VOIDED, this.status, this._providerPaymentId);
    this.addDomainEvent(new PaymentVoidedEvent(this.id, this.orderId, this._providerPaymentId || ''));
  }

  public createRefund(refundAmount: Money, reason: string | undefined, idempotencyKey: IdempotencyKey): Refund {
    if (!this._status.isSuccessful()) {
      throw new PaymentDomainError(`Cannot refund payment in state ${this.status}. Payment must be PAID or CAPTURED.`);
    }

    // Calculate total already refunded
    const totalRefundedAmount = this._refunds
      .filter((r) => r.status === RefundStatus.SUCCESS)
      .reduce((sum, r) => sum + r.amount.amount, 0);

    const remainingRefundable = this.money.amount - totalRefundedAmount;

    if (refundAmount.amount > remainingRefundable) {
      throw new PaymentDomainError(
        `Refund amount (${refundAmount.toString()}) exceeds maximum remaining refundable balance (${(remainingRefundable / 100).toFixed(2)} ${this.money.currency}).`
      );
    }

    // Check duplicate idempotencyKey in refunds
    const existingRefund = this._refunds.find((r) => r.idempotencyKey.equals(idempotencyKey));
    if (existingRefund) {
      return existingRefund;
    }

    const refund = new Refund({
      paymentId: this.id,
      amount: refundAmount,
      status: RefundStatus.PENDING,
      reason,
      idempotencyKey,
    });

    this._refunds.push(refund);
    this.transitionState(PaymentStatus.REFUND_PENDING);
    return refund;
  }

  public applyRefundSuccess(refundId: string, providerRefundId: string): void {
    const refund = this._refunds.find((r) => r.id === refundId);
    if (!refund) {
      throw new PaymentDomainError(`Refund with ID ${refundId} not found on Payment.`);
    }

    refund.markAsSuccess(providerRefundId);

    const totalSuccessfulRefunds = this._refunds
      .filter((r) => r.status === RefundStatus.SUCCESS)
      .reduce((sum, r) => sum + r.amount.amount, 0);

    const isFullRefund = totalSuccessfulRefunds >= this.money.amount;
    const targetStatus = isFullRefund ? PaymentStatus.REFUNDED : PaymentStatus.PARTIALLY_REFUNDED;

    this.transitionState(targetStatus);
    this.recordTransaction(TransactionType.REFUNDED, this.status, providerRefundId, {
      refundId,
      refundAmount: refund.amount.amount,
      isFullRefund,
    });

    this.addDomainEvent(
      new PaymentRefundedEvent(
        this.id,
        refund.id,
        this.orderId,
        refund.amount.amount,
        refund.amount.currency,
        isFullRefund,
        providerRefundId
      )
    );
  }

  private transitionState(targetStatus: PaymentStatus): void {
    this._status = this._status.transitionTo(targetStatus);
    this._updatedAt = new Date();
  }

  private recordTransaction(
    type: TransactionType,
    status: PaymentStatus,
    providerTransactionId?: string,
    metadata?: Record<string, unknown>
  ): void {
    const transaction = new PaymentTransaction({
      paymentId: this.id,
      type,
      money: this.money,
      providerTransactionId: providerTransactionId || this._providerPaymentId,
      status,
      metadata,
    });
    this._transactions.push(transaction);
  }
}
