import { PaymentProviderType } from '../../../domain/payment/enums/payment-provider.enum';
import { PaymentStatus } from '../../../domain/payment/enums/payment-status.enum';

export interface CreatePaymentProviderInput {
  paymentId: string;
  orderId: string;
  amount: number; // Minor units
  currency: string;
  description?: string;
  callbackUrl?: string;
  metadata?: Record<string, unknown>;
}

export interface PaymentProviderResponse {
  providerPaymentId: string;
  status: PaymentStatus;
  paymentUrl?: string;
  rawResponse: Record<string, unknown>;
}

export interface RefundProviderInput {
  providerPaymentId: string;
  amount: number; // Minor units
  currency: string;
  reason?: string;
}

export interface RefundProviderResponse {
  providerRefundId: string;
  status: 'SUCCESS' | 'FAILED' | 'PENDING';
  rawResponse: Record<string, unknown>;
}

export interface PaymentProvider {
  readonly providerType: PaymentProviderType;

  createPayment(input: CreatePaymentProviderInput): Promise<PaymentProviderResponse>;
  getPayment(providerPaymentId: string): Promise<PaymentProviderResponse>;
  authorizePayment(providerPaymentId: string): Promise<PaymentProviderResponse>;
  capturePayment(providerPaymentId: string, amount?: number): Promise<PaymentProviderResponse>;
  voidPayment(providerPaymentId: string): Promise<PaymentProviderResponse>;
  refundPayment(input: RefundProviderInput): Promise<RefundProviderResponse>;
}
