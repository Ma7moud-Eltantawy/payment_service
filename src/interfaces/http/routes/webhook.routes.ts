import { Router } from 'express';
import { WebhookController } from '../controllers/webhook.controller';

export const createWebhookRouter = (webhookController: WebhookController): Router => {
  const router = Router();

  router.post('/webhooks/moyasar', webhookController.handleMoyasarWebhook);

  return router;
};
