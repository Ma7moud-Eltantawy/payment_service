import { IPaymentRepository } from '../../../domain/payment/repositories/payment.repository.interface';
import { PaymentProvider } from '../ports/payment-provider.interface';
import { VerifyPaymentDTO } from '../dto/verify-payment.dto';
import { PaymentResponseDTO } from '../dto/create-payment.dto';
import { NotFoundError, BadRequestError } from '../../../shared/errors/application.error';
import { PaymentStatus } from '../../../domain/payment/enums/payment-status.enum';
import { logger } from '../../../shared/logger/pino-logger';

export class VerifyPaymentUseCase {
  constructor(
    private readonly paymentRepository: IPaymentRepository,
    private readonly paymentProvider: PaymentProvider
  ) {}

  public async execute(dto: VerifyPaymentDTO): Promise<PaymentResponseDTO> {
    const payment = await this.paymentRepository.findById(dto.paymentId);
    if (!payment) {
      throw new NotFoundError(`Payment with ID ${dto.paymentId} not found.`);
    }

    if (!payment.providerPaymentId) {
      throw new BadRequestError(`Payment ${dto.paymentId} has no provider payment ID registered.`);
    }

    // Call provider API directly to obtain ground-truth status
    const providerData = await this.paymentProvider.getPayment(payment.providerPaymentId);

    logger.info({ paymentId: payment.id, providerStatus: providerData.status }, 'Verification returned provider status');

    if (providerData.status === PaymentStatus.PAID) {
      payment.markAsPaid(providerData.providerPaymentId);
    } else if (providerData.status === PaymentStatus.AUTHORIZED) {
      payment.markAsAuthorized(providerData.providerPaymentId);
    } else if (providerData.status === PaymentStatus.FAILED) {
      payment.markAsFailed('Provider marked payment as failed');
    }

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
      createdAt: saved.createdAt.toISOString(),
      updatedAt: saved.updatedAt.toISOString(),
    };
  }
}
