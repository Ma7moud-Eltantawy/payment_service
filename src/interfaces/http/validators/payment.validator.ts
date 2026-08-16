import { z } from 'zod';

export const createPaymentSchema = z.object({
  orderId: z.string().min(1, 'orderId is required'),
  customerId: z.string().min(1, 'customerId is required'),
  amount: z.number().int().positive('Amount must be a positive integer in minor units (e.g. 10050 for 100.50 SAR)'),
  currency: z.string().length(3).optional().default('SAR'),
  description: z.string().optional(),
  provider: z.enum(['MOYASAR', 'STRIPE', 'PAYMOB', 'MYFATOORAH']).optional().default('MOYASAR'),
  idempotencyKey: z.string().min(8, 'Idempotency-Key must be at least 8 characters long'),
  callbackUrl: z.string().url().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const refundPaymentSchema = z.object({
  amount: z.number().int().positive('Refund amount must be a positive integer in minor units'),
  currency: z.string().length(3).optional(),
  reason: z.string().optional(),
  idempotencyKey: z.string().min(8, 'Idempotency-Key must be at least 8 characters long'),
});

export const capturePaymentSchema = z.object({
  amount: z.number().int().positive().optional(),
});

export const webhookPayloadSchema = z.object({
  id: z.string(),
  type: z.string(),
  data: z.record(z.unknown()),
});
