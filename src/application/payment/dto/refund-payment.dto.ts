export interface RefundPaymentDTO {
  paymentId: string;
  amount: number; // Minor units
  currency?: string;
  reason?: string;
  idempotencyKey: string;
}

export interface RefundResponseDTO {
  refundId: string;
  paymentId: string;
  providerRefundId?: string;
  amount: number;
  currency: string;
  status: string;
  reason?: string;
  createdAt: string;
}
