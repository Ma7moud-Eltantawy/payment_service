export interface CreatePaymentDTO {
  orderId: string;
  customerId: string;
  amount: number; // Minor units
  currency?: string;
  description?: string;
  provider?: string;
  idempotencyKey: string;
  callbackUrl?: string;
  metadata?: Record<string, unknown>;
}

export interface PaymentResponseDTO {
  paymentId: string;
  orderId: string;
  customerId: string;
  amount: number;
  currency: string;
  status: string;
  provider: string;
  providerPaymentId?: string;
  paymentUrl?: string;
  createdAt: string;
  updatedAt: string;
}
