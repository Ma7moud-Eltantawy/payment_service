import { Money } from '../value-objects/money.vo';
import { IdempotencyKey } from '../value-objects/idempotency-key.vo';
import { PaymentDomainError } from '../errors/payment-domain.error';

export enum RefundStatus {
  PENDING = 'PENDING',
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
}

export interface RefundProps {
  id?: string;
  paymentId: string;
  providerRefundId?: string;
  amount: Money;
  status: RefundStatus;
  reason?: string;
  idempotencyKey: IdempotencyKey;
  createdAt?: Date;
  updatedAt?: Date;
}

export class Refund {
  public readonly id: string;
  public readonly paymentId: string;
  public providerRefundId?: string;
  public readonly amount: Money;
  public status: RefundStatus;
  public readonly reason?: string;
  public readonly idempotencyKey: IdempotencyKey;
  public readonly createdAt: Date;
  public updatedAt: Date;

  constructor(props: RefundProps) {
    this.id = props.id || crypto.randomUUID();
    this.paymentId = props.paymentId;
    this.providerRefundId = props.providerRefundId;
    this.amount = props.amount;
    this.status = props.status;
    this.reason = props.reason;
    this.idempotencyKey = props.idempotencyKey;
    this.createdAt = props.createdAt || new Date();
    this.updatedAt = props.updatedAt || new Date();
  }

  public markAsSuccess(providerRefundId: string): void {
    if (this.status === RefundStatus.SUCCESS) return;
    this.status = RefundStatus.SUCCESS;
    this.providerRefundId = providerRefundId;
    this.updatedAt = new Date();
  }

  public markAsFailed(reason?: string): void {
    if (this.status === RefundStatus.FAILED) return;
    this.status = RefundStatus.FAILED;
    this.updatedAt = new Date();
  }
}
