import { Router } from 'express';
import { PaymentController } from '../controllers/payment.controller';
import { serviceAuthMiddleware } from '../middlewares/auth.middleware';
import { idempotencyHeaderMiddleware } from '../middlewares/idempotency.middleware';

export const createPaymentRouter = (paymentController: PaymentController): Router => {
  const router = Router();

  router.use(serviceAuthMiddleware);

  router.post('/payments', idempotencyHeaderMiddleware, paymentController.createPayment);
  router.get('/payments/:id', paymentController.getPaymentById);
  router.post('/payments/:id/verify', paymentController.verifyPayment);
  router.post('/payments/:id/refund', idempotencyHeaderMiddleware, paymentController.refundPayment);
  router.post('/payments/:id/capture', paymentController.capturePayment);
  router.post('/payments/:id/void', paymentController.voidPayment);
  router.post('/payments/:id/retry', paymentController.retryPayment);

  return router;
};
