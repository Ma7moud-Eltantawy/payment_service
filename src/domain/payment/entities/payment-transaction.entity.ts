import { TransactionType } from '../enums/transaction-type.enum';
import { PaymentStatus } from '../enums/payment-status.enum';
import { Money } from '../value-objects/money.vo';

export interface PaymentTransactionProps {
  id?: string;
  paymentId: string;
  type: TransactionType;
  money: Money;
  providerTransactionId?: string;
  status: PaymentStatus;
  metadata?: Record<string, unknown>;
  createdAt?: Date;
}

export class PaymentTransaction {
  public readonly id: string;
  public readonly paymentId: string;
  public readonly type: TransactionType;
  public readonly money: Money;
  public readonly providerTransactionId?: string;
  public readonly status: PaymentStatus;
  public readonly metadata?: Record<string, unknown>;
  public readonly createdAt: Date;

  constructor(props: PaymentTransactionProps) {
    this.id = props.id || crypto.randomUUID();
    this.paymentId = props.paymentId;
    this.type = props.type;
    this.money = props.money;
    this.providerTransactionId = props.providerTransactionId;
    this.status = props.status;
    this.metadata = props.metadata;
    this.createdAt = props.createdAt || new Date();
  }
}
