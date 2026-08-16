import {
  PaymentProvider,
  CreatePaymentProviderInput,
  PaymentProviderResponse,
  RefundProviderInput,
  RefundProviderResponse,
} from '../../../application/payment/ports/payment-provider.interface';
import { PaymentProviderType } from '../../../domain/payment/enums/payment-provider.enum';
import { MoyasarClient } from './moyasar-client';
import { MoyasarMapper } from './moyasar.mapper';
import { logger } from '../../../shared/logger/pino-logger';

export class MoyasarPaymentProvider implements PaymentProvider {
  public readonly providerType = PaymentProviderType.MOYASAR;

  constructor(private readonly client: MoyasarClient) {}

  public async createPayment(input: CreatePaymentProviderInput): Promise<PaymentProviderResponse> {
    logger.info({ paymentId: input.paymentId, amount: input.amount }, 'Creating Moyasar payment invoice');

    // Create Moyasar invoice or payment object
    const moyasarRes = await this.client.createInvoice({
      amount: input.amount,
      currency: input.currency,
      description: input.description || `Payment for order ${input.orderId}`,
      callback_url: input.callbackUrl,
      metadata: {
        ...input.metadata,
        paymentId: input.paymentId,
        orderId: input.orderId,
      },
    });

    return MoyasarMapper.mapPaymentResponse(moyasarRes);
  }

  public async getPayment(providerPaymentId: string): Promise<PaymentProviderResponse> {
    const raw = await this.client.fetchPayment(providerPaymentId);
    return MoyasarMapper.mapPaymentResponse(raw);
  }

  public async authorizePayment(providerPaymentId: string): Promise<PaymentProviderResponse> {
    const raw = await this.client.fetchPayment(providerPaymentId);
    return MoyasarMapper.mapPaymentResponse(raw);
  }

  public async capturePayment(providerPaymentId: string, amount?: number): Promise<PaymentProviderResponse> {
    const raw = await this.client.capturePayment(providerPaymentId, amount);
    return MoyasarMapper.mapPaymentResponse(raw);
  }

  public async voidPayment(providerPaymentId: string): Promise<PaymentProviderResponse> {
    const raw = await this.client.voidPayment(providerPaymentId);
    return MoyasarMapper.mapPaymentResponse(raw);
  }

  public async refundPayment(input: RefundProviderInput): Promise<RefundProviderResponse> {
    const raw = await this.client.refundPayment(input.providerPaymentId, input.amount, input.reason);
    return MoyasarMapper.mapRefundResponse(raw);
  }
}
