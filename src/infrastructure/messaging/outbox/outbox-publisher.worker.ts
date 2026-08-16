import { IOutboxRepository } from '../../../domain/payment/repositories/outbox.repository.interface';
import { IEventBus } from '../../../application/payment/ports/event-bus.interface';
import { logger } from '../../../shared/logger/pino-logger';

export class OutboxPublisherWorker {
  private timer?: NodeJS.Timeout;
  private isRunning = false;

  constructor(
    private readonly outboxRepository: IOutboxRepository,
    private readonly eventBus: IEventBus,
    private readonly intervalMs = 5000
  ) {}

  public start(): void {
    logger.info({ intervalMs: this.intervalMs }, 'Starting Transactional Outbox Publisher Worker.');
    this.timer = setInterval(() => this.processOutbox(), this.intervalMs);
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
    logger.info('Stopped Transactional Outbox Publisher Worker.');
  }

  public async processOutbox(): Promise<number> {
    if (this.isRunning) return 0;
    this.isRunning = true;

    let processedCount = 0;
    try {
      const pendingMessages = await this.outboxRepository.fetchPendingEvents(50);
      for (const msg of pendingMessages) {
        try {
          await this.eventBus.publish({
            eventId: msg.id,
            aggregateType: msg.aggregateType,
            aggregateId: msg.aggregateId,
            eventType: msg.eventType,
            payload: msg.payload,
            createdAt: msg.createdAt,
          });

          await this.outboxRepository.markAsPublished(msg.id);
          processedCount++;
        } catch (err: unknown) {
          const errorMessage = err instanceof Error ? err.message : 'Publish error';
          logger.error({ err, outboxId: msg.id }, 'Failed to publish outbox event');
          await this.outboxRepository.markAsFailed(msg.id, errorMessage);
        }
      }
    } catch (err) {
      logger.error({ err }, 'Error querying outbox table');
    } finally {
      this.isRunning = false;
    }

    return processedCount;
  }
}
