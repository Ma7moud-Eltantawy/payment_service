import { Response } from 'express';
import { CustomRequest } from '../../../shared/types';
import { ProcessWebhookUseCase } from '../../../application/payment/use-cases/process-webhook.use-case';
import { MoyasarWebhookHandler } from '../../../infrastructure/payment-providers/moyasar/moyasar-webhook.handler';
import { UnauthorizedError } from '../../../shared/errors/application.error';
import { logger } from '../../../shared/logger/pino-logger';

export class WebhookController {
  constructor(private readonly processWebhookUseCase: ProcessWebhookUseCase) {}

  public handleMoyasarWebhook = async (req: CustomRequest, res: Response): Promise<void> => {
    const signature = req.headers['x-moyasar-signature'] as string;
    const secret = (req.body?.secret as string) || (req.headers['x-webhook-secret'] as string);

    // 1. Authenticate webhook signature/secret
    const isValid = MoyasarWebhookHandler.verifyAuthenticity(req.body, signature, secret);
    if (!isValid) {
      logger.warn({ ip: req.ip }, 'Rejected unauthorized Moyasar webhook signature');
      throw new UnauthorizedError('Invalid Moyasar webhook signature or secret credentials.');
    }

    // 2. Delegate to ProcessWebhookUseCase asynchronously
    const eventId = req.body.id || req.body.data?.id || `evt_${Date.now()}`;
    const eventType = req.body.type || req.body.event || 'payment.updated';

    const result = await this.processWebhookUseCase.execute(
      {
        id: eventId,
        type: eventType,
        data: req.body.data || req.body,
        secret,
      },
      {
        provider: 'MOYASAR',
        signature,
      }
    );

    // 3. Return HTTP 200 fast to gateway
    res.status(200).json({
      success: true,
      message: result.message,
      processed: result.processed,
    });
  };
}
