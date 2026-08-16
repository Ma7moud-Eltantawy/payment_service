import { IPaymentRepository } from '../../../domain/payment/repositories/payment.repository.interface';
import { PaymentProvider } from '../ports/payment-provider.interface';
import { RefundPaymentDTO, RefundResponseDTO } from '../dto/refund-payment.dto';
import { Money } from '../../../domain/payment/value-objects/money.vo';
import { IdempotencyKey } from '../../../domain/payment/value-objects/idempotency-key.vo';
import { NotFoundError, BadRequestError } from '../../../shared/errors/application.error';
import { logger } from '../../../shared/logger/pino-logger';

export class RefundPaymentUseCase {
  constructor(
    private readonly paymentRepository: IPaymentRepository,
    private readonly paymentProvider: PaymentProvider
  ) {}

  public async execute(dto: RefundPaymentDTO): Promise<RefundResponseDTO> {
    const payment = await this.paymentRepository.findById(dto.paymentId);
    if (!payment) {
      throw new NotFoundError(`Payment with ID ${dto.paymentId} not found.`);
    }

    if (!payment.providerPaymentId) {
      throw new BadRequestError(`Payment ${dto.paymentId} has no provider payment ID registered.`);
    }

    const refundAmount = new Money(dto.amount, dto.currency || payment.money.currency);
    const idempotencyKey = new IdempotencyKey(dto.idempotencyKey);

    // 1. Domain Validation & Refund Entity Creation inside Aggregate Root
    const refund = payment.createRefund(refundAmount, dto.reason, idempotencyKey);

    // If refund already succeeded previously (idempotent call)
    if (refund.status === 'SUCCESS' && refund.providerRefundId) {
      return {
        refundId: refund.id,
        paymentId: payment.id,
        providerRefundId: refund.providerRefundId,
        amount: refund.amount.amount,
        currency: refund.amount.currency,
        status: refund.status,
        reason: refund.reason,
        createdAt: refund.createdAt.toISOString(),
      };
    }

    // 2. Persist Refund creation state
    await this.paymentRepository.save(payment);

    // 3. Call Payment Provider Refund API
    try {
      const providerRefundRes = await this.paymentProvider.refundPayment({
        providerPaymentId: payment.providerPaymentId,
        amount: refundAmount.amount,
        currency: refundAmount.currency,
        reason: dto.reason,
      });

      if (providerRefundRes.status === 'SUCCESS' || providerRefundRes.status === 'PENDING') {
        payment.applyRefundSuccess(refund.id, providerRefundRes.providerRefundId);
      } else {
        refund.markAsFailed('Provider refund attempt failed');
      }

      const savedPayment = await this.paymentRepository.save(payment, [...payment.domainEvents]);
      const updatedRefund = savedPayment.refunds.find((r) => r.id === refund.id) || refund;

      return {
        refundId: updatedRefund.id,
        paymentId: savedPayment.id,
        providerRefundId: updatedRefund.providerRefundId,
        amount: updatedRefund.amount.amount,
        currency: updatedRefund.amount.currency,
        status: updatedRefund.status,
        reason: updatedRefund.reason,
        createdAt: updatedRefund.createdAt.toISOString(),
      };
    } catch (err: unknown) {
      logger.error({ err, paymentId: payment.id, refundId: refund.id }, 'Failed provider refund execution');
      refund.markAsFailed(err instanceof Error ? err.message : 'Refund execution failed');
      await this.paymentRepository.save(payment);
      throw err;
    }
  }
}
