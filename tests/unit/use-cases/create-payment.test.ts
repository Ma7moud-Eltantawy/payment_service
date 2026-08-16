import { describe, it, expect, vi } from 'vitest';
import { CreatePaymentUseCase } from '../../../src/application/payment/use-cases/create-payment.use-case';
import { PaymentProviderType } from '../../../src/domain/payment/enums/payment-provider.enum';
import { PaymentStatus } from '../../../src/domain/payment/enums/payment-status.enum';

describe('CreatePaymentUseCase', () => {
  it('should return existing payment when idempotencyKey is already registered', async () => {
    const mockPayment = {
      id: 'pay_existing_123',
      orderId: 'ord_1',
      customerId: 'cust_1',
      money: { amount: 10050, currency: 'SAR' },
      status: PaymentStatus.INITIATED,
      provider: PaymentProviderType.MOYASAR,
      providerPaymentId: 'moy_123',
      idempotencyKey: { value: 'idemp_key_123' },
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any;

    const mockRepo = {
      findByIdempotencyKey: vi.fn().mockResolvedValue(mockPayment),
      save: vi.fn(),
    } as any;

    const mockProvider = {
      createPayment: vi.fn(),
    } as any;

    const mockOrderClient = {
      getOrderDetails: vi.fn().mockResolvedValue({ amount: 10050, currency: 'SAR' }),
    } as any;

    const useCase = new CreatePaymentUseCase(mockRepo, mockProvider, mockOrderClient);
    const result = await useCase.execute({
      orderId: 'ord_1',
      customerId: 'cust_1',
      amount: 10050,
      idempotencyKey: 'idemp_key_123',
    });

    expect(result.paymentId).toBe('pay_existing_123');
    expect(mockProvider.createPayment).not.toHaveBeenCalled();
  });
});
