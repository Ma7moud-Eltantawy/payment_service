import { IPaymentRepository } from '../../../domain/payment/repositories/payment.repository.interface';
import { WebhookPayloadDTO, WebhookHeaderData } from '../dto/webhook-payload.dto';
import { PaymentStatus } from '../../../domain/payment/enums/payment-status.enum';
import { logger } from '../../../shared/logger/pino-logger';

export class ProcessWebhookUseCase {
  constructor(private readonly paymentRepository: IPaymentRepository) {}

  public async execute(payload: WebhookPayloadDTO, headers: WebhookHeaderData): Promise<{ processed: boolean; message: string }> {
    const provider = headers.provider || 'MOYASAR';
    const externalEventId = payload.id;

    // 1. Record webhook event for idempotency
    const { id: webhookRecordId, isDuplicate } = await this.paymentRepository.saveWebhookEvent({
      provider,
      externalEventId,
      eventType: payload.type,
      paymentId: (payload.data?.id as string) || undefined,
      payload: payload as unknown as Record<string, unknown>,
    });

    if (isDuplicate) {
      logger.info({ provider, externalEventId }, 'Duplicate webhook event received, skipping execution.');
      return { processed: false, message: 'Duplicate webhook event ignored' };
    }

    try {
      // 2. Extract provider payment ID from webhook payload
      const providerPaymentId = (payload.data?.id as string) || payload.id;
      if (!providerPaymentId) {
        await this.paymentRepository.updateWebhookEventStatus(webhookRecordId, 'SKIPPED', 'No payment ID found in webhook payload');
        return { processed: false, message: 'No payment ID in payload' };
      }

      // 3. Find payment by providerPaymentId or fallback
      let payment = await this.paymentRepository.findByProviderPaymentId(providerPaymentId);
      if (!payment && payload.data?.metadata && typeof payload.data.metadata === 'object') {
        const paymentId = (payload.data.metadata as Record<string, unknown>).paymentId as string;
        if (paymentId) {
          payment = await this.paymentRepository.findById(paymentId);
        }
      }

      if (!payment) {
        logger.warn({ providerPaymentId }, 'Payment record not found for webhook event');
        await this.paymentRepository.updateWebhookEventStatus(webhookRecordId, 'FAILED', `Payment record not found for providerPaymentId ${providerPaymentId}`);
        return { processed: false, message: 'Payment record not found' };
      }

      // 4. Determine state transition based on event type & status
      const providerStatus = (payload.data?.status as string || '').toLowerCase();
      const eventType = payload.type.toLowerCase();

      if (eventType.includes('paid') || providerStatus === 'paid') {
        payment.markAsPaid(providerPaymentId);
      } else if (eventType.includes('authorized') || providerStatus === 'authorized') {
        payment.markAsAuthorized(providerPaymentId);
      } else if (eventType.includes('failed') || providerStatus === 'failed') {
        const failureReason = (payload.data?.message as string) || 'Webhook reported payment failure';
        payment.markAsFailed(failureReason);
      } else if (eventType.includes('captured') || providerStatus === 'captured') {
        payment.markAsCaptured();
      } else if (eventType.includes('voided') || providerStatus === 'voided') {
        payment.markAsVoided();
      }

      // 5. Persist Payment state and Outbox events
      await this.paymentRepository.save(payment, [...payment.domainEvents]);
      await this.paymentRepository.updateWebhookEventStatus(webhookRecordId, 'PROCESSED');

      logger.info({ paymentId: payment.id, newStatus: payment.status }, 'Successfully processed webhook event');
      return { processed: true, message: 'Webhook processed successfully' };
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Webhook processing error';
      logger.error({ err, webhookRecordId }, 'Error processing webhook event');
      await this.paymentRepository.updateWebhookEventStatus(webhookRecordId, 'FAILED', errorMessage);
      throw err;
    }
  }
}
