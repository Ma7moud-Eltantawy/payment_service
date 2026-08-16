import express, { Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';

import { AppContainer } from './composition/container';
import { correlationMiddleware } from './interfaces/http/middlewares/correlation.middleware';
import { globalErrorHandler } from './interfaces/http/middlewares/error-handler.middleware';
import { createPaymentRouter } from './interfaces/http/routes/payment.routes';
import { createWebhookRouter } from './interfaces/http/routes/webhook.routes';
import { swaggerSpec } from './interfaces/http/swagger/swagger.config';

export const createApp = (container: AppContainer): Express => {
  const app = express();

  // Security Middlewares
  app.use(helmet());
  app.use(cors());

  // Rate Limiting Middleware
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 200,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Too many requests, please try again later.' } },
  });
  app.use(limiter);

  // Body Parser and Correlation Middlewares
  app.use(express.json({ limit: '1mb' }));
  app.use(correlationMiddleware);

  // OpenAPI Swagger Documentation UI
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

  // Health Check Endpoint
  app.get('/health', (_req, res) => {
    res.status(200).json({
      status: 'UP',
      service: 'payment-microservice',
      timestamp: new Date().toISOString(),
    });
  });

  // API Routes
  app.use('/api/v1', createPaymentRouter(container.paymentController));
  app.use('/api/v1', createWebhookRouter(container.webhookController));

  // Global Error Handler Middleware
  app.use(globalErrorHandler);

  return app;
};
