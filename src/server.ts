import { createContainer } from './composition/container';
import { createApp } from './app';
import { config } from './shared/config/environment';
import { logger } from './shared/logger/pino-logger';

const startServer = async () => {
  const container = createContainer();

  try {
    // 1. Connect to PostgreSQL DB via Prisma
    await container.prismaService.connect();

    // 2. Start Transactional Outbox Worker
    container.outboxPublisherWorker.start();

    // 3. Start Reconciliation Job
    container.reconciliationJob.start();

    // 4. Express HTTP Server Startup
    const app = createApp(container);
    const server = app.listen(config.port, () => {
      logger.info(
        `Payment Microservice running in [${config.env}] mode on port ${config.port}. Swagger docs available at http://localhost:${config.port}/docs`
      );
    });

    // 5. Graceful Shutdown Signals Handler
    const shutdown = async (signal: string) => {
      logger.info({ signal }, 'Graceful shutdown signal received. Terminating workers and connections...');
      container.outboxPublisherWorker.stop();
      container.reconciliationJob.stop();

      server.close(async () => {
        await container.prismaService.disconnect();
        logger.info('Payment Microservice server stopped cleanly.');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    logger.error({ error }, 'Fatal error during Payment Microservice startup.');
    process.exit(1);
  }
};

startServer();
