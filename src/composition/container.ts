import { PrismaService } from '../infrastructure/database/prisma.service';
import { PrismaPaymentRepository } from '../infrastructure/database/repositories/prisma-payment.repository';
import { PrismaOutboxRepository } from '../infrastructure/database/repositories/prisma-outbox.repository';
import { MoyasarClient } from '../infrastructure/payment-providers/moyasar/moyasar-client';
import { MoyasarPaymentProvider } from '../infrastructure/payment-providers/moyasar/moyasar-payment.provider';
import { OrderServiceClient } from '../infrastructure/http-clients/order-service.client';
import { BullMQEventBus } from '../infrastructure/messaging/bullmq-event-bus';
import { OutboxPublisherWorker } from '../infrastructure/messaging/outbox/outbox-publisher.worker';

import { CreatePaymentUseCase } from '../application/payment/use-cases/create-payment.use-case';
import { VerifyPaymentUseCase } from '../application/payment/use-cases/verify-payment.use-case';
import { ProcessWebhookUseCase } from '../application/payment/use-cases/process-webhook.use-case';
import { RefundPaymentUseCase } from '../application/payment/use-cases/refund-payment.use-case';
import { CapturePaymentUseCase } from '../application/payment/use-cases/capture-payment.use-case';
import { VoidPaymentUseCase } from '../application/payment/use-cases/void-payment.use-case';
import { RetryPaymentUseCase } from '../application/payment/use-cases/retry-payment.use-case';
import { ReconcilePaymentsUseCase } from '../application/payment/use-cases/reconcile-payments.use-case';

import { PaymentController } from '../interfaces/http/controllers/payment.controller';
import { WebhookController } from '../interfaces/http/controllers/webhook.controller';
import { ReconciliationJob } from '../infrastructure/messaging/jobs/reconciliation.job';
import { config } from '../shared/config/environment';

export interface AppContainer {
  prismaService: PrismaService;
  paymentRepository: PrismaPaymentRepository;
  outboxRepository: PrismaOutboxRepository;
  paymentProvider: MoyasarPaymentProvider;
  orderServiceClient: OrderServiceClient;
  eventBus: BullMQEventBus;
  outboxPublisherWorker: OutboxPublisherWorker;
  reconciliationJob: ReconciliationJob;
  paymentController: PaymentController;
  webhookController: WebhookController;
}

export const createContainer = (): AppContainer => {
  // 1. Singletons & Clients
  const prismaService = PrismaService.getInstance();
  const paymentRepository = new PrismaPaymentRepository(prismaService);
  const outboxRepository = new PrismaOutboxRepository(prismaService);
  const moyasarClient = new MoyasarClient();
  const paymentProvider = new MoyasarPaymentProvider(moyasarClient);
  const orderServiceClient = new OrderServiceClient();
  const eventBus = new BullMQEventBus();

  // 2. Use Cases
  const createPaymentUseCase = new CreatePaymentUseCase(paymentRepository, paymentProvider, orderServiceClient);
  const verifyPaymentUseCase = new VerifyPaymentUseCase(paymentRepository, paymentProvider);
  const processWebhookUseCase = new ProcessWebhookUseCase(paymentRepository);
  const refundPaymentUseCase = new RefundPaymentUseCase(paymentRepository, paymentProvider);
  const capturePaymentUseCase = new CapturePaymentUseCase(paymentRepository, paymentProvider);
  const voidPaymentUseCase = new VoidPaymentUseCase(paymentRepository, paymentProvider);
  const retryPaymentUseCase = new RetryPaymentUseCase(paymentRepository, paymentProvider);
  const reconcilePaymentsUseCase = new ReconcilePaymentsUseCase(paymentRepository, paymentProvider);

  // 3. Controllers
  const paymentController = new PaymentController(
    createPaymentUseCase,
    verifyPaymentUseCase,
    refundPaymentUseCase,
    capturePaymentUseCase,
    voidPaymentUseCase,
    retryPaymentUseCase,
    paymentRepository
  );

  const webhookController = new WebhookController(processWebhookUseCase);

  // 4. Background Workers & Jobs
  const outboxPublisherWorker = new OutboxPublisherWorker(outboxRepository, eventBus, config.jobs.outboxPublishIntervalMs);
  const reconciliationJob = new ReconciliationJob(reconcilePaymentsUseCase, 15 * 60 * 1000);

  return {
    prismaService,
    paymentRepository,
    outboxRepository,
    paymentProvider,
    orderServiceClient,
    eventBus,
    outboxPublisherWorker,
    reconciliationJob,
    paymentController,
    webhookController,
  };
};
