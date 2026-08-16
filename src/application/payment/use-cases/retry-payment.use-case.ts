import { IPaymentRepository } from '../../../domain/payment/repositories/payment.repository.interface';
import { PaymentProvider } from '../ports/payment-provider.interface';
import { PaymentResponseDTO } from '../dto/create-payment.dto';
import { NotFoundError } from '../../../shared/errors/application.error';
import { logger } from '../../../shared/logger/pino-logger';

export class RetryPaymentUseCase {
  constructor(
    private readonly paymentRepository: IPaymentRepository,
    private readonly paymentProvider: PaymentProvider
  ) {}

  public async execute(paymentId: string, callbackUrl?: string): Promise<PaymentResponseDTO> {
    const payment = await this.paymentRepository.findById(paymentId);
    if (!payment) {
      throw new NotFoundError(`Payment with ID ${paymentId} not found.`);
    }

    logger.info({ paymentId, attemptsCount: payment.attempts.length }, 'Initiating payment attempt retry');

    const providerRes = await this.paymentProvider.createPayment({
      paymentId: payment.id,
      orderId: payment.orderId,
      amount: payment.money.amount,
      currency: payment.money.currency,
      description: payment.description,
      callbackUrl,
      metadata: payment.metadata,
    });

    payment.createAttempt(providerRes.rawResponse, providerRes.providerPaymentId);
    payment.markAsPending(providerRes.providerPaymentId);

    const saved = await this.paymentRepository.save(payment, [...payment.domainEvents]);

    return {
      paymentId: saved.id,
      orderId: saved.orderId,
      customerId: saved.customerId,
      amount: saved.money.amount,
      currency: saved.money.currency,
      status: saved.status,
      provider: saved.provider,
      providerPaymentId: saved.providerPaymentId,
      paymentUrl: providerRes.paymentUrl,
      createdAt: saved.createdAt.toISOString(),
      updatedAt: saved.updatedAt.toISOString(),
    };
  }
}
