import { IPaymentRepository } from '../../../domain/payment/repositories/payment.repository.interface';
import { PaymentProvider } from '../ports/payment-provider.interface';
import { IOrderServiceClient } from '../ports/order-service-client.interface';
import { CreatePaymentDTO, PaymentResponseDTO } from '../dto/create-payment.dto';
import { Money } from '../../../domain/payment/value-objects/money.vo';
import { IdempotencyKey } from '../../../domain/payment/value-objects/idempotency-key.vo';
import { Payment } from '../../../domain/payment/entities/payment.entity';
import { PaymentProviderType } from '../../../domain/payment/enums/payment-provider.enum';
import { BadRequestError, UnprocessableEntityError } from '../../../shared/errors/application.error';
import { logger } from '../../../shared/logger/pino-logger';

export class CreatePaymentUseCase {
  constructor(
    private readonly paymentRepository: IPaymentRepository,
    private readonly paymentProvider: PaymentProvider,
    private readonly orderServiceClient: IOrderServiceClient
  ) {}

  public async execute(dto: CreatePaymentDTO): Promise<PaymentResponseDTO> {
    const idempotencyKey = new IdempotencyKey(dto.idempotencyKey);

    // 1. Idempotency Check: check if payment already exists
    const existingPayment = await this.paymentRepository.findByIdempotencyKey(idempotencyKey.value);
    if (existingPayment) {
      logger.info({ idempotencyKey: idempotencyKey.value, paymentId: existingPayment.id }, 'Returning existing payment for idempotent request');
      return this.mapToResponse(existingPayment);
    }

    // 2. Financial Integrity Verification: fetch authoritative order amount from Order Service
    const orderDetails = await this.orderServiceClient.getOrderDetails(dto.orderId);
    if (!orderDetails) {
      throw new BadRequestError(`Order with ID ${dto.orderId} does not exist.`);
    }

    if (orderDetails.amount !== dto.amount) {
      throw new UnprocessableEntityError(
        `Financial integrity violation: Provided amount (${dto.amount}) does not match authoritative Order amount (${orderDetails.amount}).`
      );
    }

    const money = new Money(dto.amount, dto.currency || orderDetails.currency || 'SAR');

    // 3. Instantiate Payment Domain Aggregate Root
    const providerType = (dto.provider as PaymentProviderType) || PaymentProviderType.MOYASAR;
    const payment = new Payment({
      orderId: dto.orderId,
      customerId: dto.customerId,
      money,
      provider: providerType,
      idempotencyKey,
      description: dto.description,
      metadata: dto.metadata,
    });

    // 4. Call Payment Provider abstraction
    try {
      const providerResponse = await this.paymentProvider.createPayment({
        paymentId: payment.id,
        orderId: payment.orderId,
        amount: payment.money.amount,
        currency: payment.money.currency,
        description: payment.description,
        callbackUrl: dto.callbackUrl,
        metadata: dto.metadata,
      });

      // 5. Create Payment Attempt in aggregate & update status based on provider response
      payment.createAttempt(providerResponse.rawResponse, providerResponse.providerPaymentId);
      payment.markAsPending(providerResponse.providerPaymentId);

      // 6. Persist Payment + Outbox Events in atomic DB transaction
      const savedPayment = await this.paymentRepository.save(payment, [...payment.domainEvents]);

      return this.mapToResponse(savedPayment, providerResponse.paymentUrl);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Provider creation error';
      logger.error({ err, paymentId: payment.id }, 'Failed to initiate payment with provider');
      payment.markAsFailed(errorMessage);
      await this.paymentRepository.save(payment, [...payment.domainEvents]);
      throw err;
    }
  }

  private mapToResponse(payment: Payment, paymentUrl?: string): PaymentResponseDTO {
    return {
      paymentId: payment.id,
      orderId: payment.orderId,
      customerId: payment.customerId,
      amount: payment.money.amount,
      currency: payment.money.currency,
      status: payment.status,
      provider: payment.provider,
      providerPaymentId: payment.providerPaymentId,
      paymentUrl,
      createdAt: payment.createdAt.toISOString(),
      updatedAt: payment.updatedAt.toISOString(),
    };
  }
}
