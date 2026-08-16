import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  logLevel: process.env.LOG_LEVEL || 'info',
  databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgres_password@localhost:5432/payment_db?schema=public',
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
  },
  security: {
    serviceApiSecret: process.env.SERVICE_API_SECRET || 'super-secret-service-token-change-in-prod',
    jwtSecret: process.env.JWT_SECRET || 'super-secret-jwt-key',
  },
  moyasar: {
    apiKey: process.env.MOYASAR_API_KEY || 'sk_test_mock_moyasar_key_12345',
    baseUrl: process.env.MOYASAR_BASE_URL || 'https://api.moyasar.com/v1',
    webhookSecret: process.env.MOYASAR_WEBHOOK_SECRET || 'whsec_mock_moyasar_secret_abc123',
  },
  services: {
    orderServiceUrl: process.env.ORDER_SERVICE_URL || 'http://localhost:4000/api/v1',
    orderServiceApiKey: process.env.ORDER_SERVICE_API_KEY || 'order-service-internal-api-key',
  },
  jobs: {
    outboxPublishIntervalMs: parseInt(process.env.OUTBOX_PUBLISH_INTERVAL_MS || '5000', 10),
    reconciliationCron: process.env.RECONCILIATION_CRON_SCHEDULE || '*/15 * * * *',
  },
};
