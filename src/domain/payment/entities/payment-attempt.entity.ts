import { PaymentProviderType } from '../enums/payment-provider.enum';
import { PaymentStatus } from '../enums/payment-status.enum';

export interface PaymentAttemptProps {
  id?: string;
  paymentId: string;
  attemptNumber: number;
  provider: PaymentProviderType;
  providerPaymentId?: string;
  status: PaymentStatus;
  rawResponse?: Record<string, unknown>;
  createdAt?: Date;
}

export class PaymentAttempt {
  public readonly id: string;
  public readonly paymentId: string;
  public readonly attemptNumber: number;
  public readonly provider: PaymentProviderType;
  public readonly providerPaymentId?: string;
  public readonly status: PaymentStatus;
  public readonly rawResponse?: Record<string, unknown>;
  public readonly createdAt: Date;

  constructor(props: PaymentAttemptProps) {
    this.id = props.id || crypto.randomUUID();
    this.paymentId = props.paymentId;
    this.attemptNumber = props.attemptNumber;
    this.provider = props.provider;
    this.providerPaymentId = props.providerPaymentId;
    this.status = props.status;
    this.rawResponse = props.rawResponse;
    this.createdAt = props.createdAt || new Date();
  }
}
