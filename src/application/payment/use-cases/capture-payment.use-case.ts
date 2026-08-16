import { IPaymentRepository } from '../../../domain/payment/repositories/payment.repository.interface';
import { PaymentProvider } from '../ports/payment-provider.interface';
import { PaymentResponseDTO } from '../dto/create-payment.dto';
import { NotFoundError, BadRequestError } from '../../../shared/errors/application.error';

export class CapturePaymentUseCase {
  constructor(
    private readonly paymentRepository: IPaymentRepository,
    private readonly paymentProvider: PaymentProvider
  ) {}

  public async execute(paymentId: string, amount?: number): Promise<PaymentResponseDTO> {
    const payment = await this.paymentRepository.findById(paymentId);
    if (!payment) {
      throw new NotFoundError(`Payment with ID ${paymentId} not found.`);
    }

    if (!payment.providerPaymentId) {
      throw new BadRequestError(`Payment ${paymentId} has no provider payment ID registered.`);
    }

    const providerRes = await this.paymentProvider.capturePayment(payment.providerPaymentId, amount);

    payment.markAsCaptured();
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
