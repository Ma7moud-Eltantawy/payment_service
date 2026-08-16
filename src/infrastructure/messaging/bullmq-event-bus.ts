import { Queue, Worker } from 'bullmq';
import Redis from 'ioredis';
import { IEventBus } from '../../application/payment/ports/event-bus.interface';
import { config } from '../../shared/config/environment';
import { logger } from '../../shared/logger/pino-logger';

export class BullMQEventBus implements IEventBus {
  private queue: Queue;
  private redisConnection: Redis;

  constructor() {
    this.redisConnection = new Redis({
      host: config.redis.host,
      port: config.redis.port,
      password: config.redis.password,
      maxRetriesPerRequest: null,
    });

    this.queue = new Queue('payment-domain-events', {
      connection: this.redisConnection,
    });
  }

  public async publish(event: Record<string, unknown>): Promise<void> {
    const eventType = (event.eventType as string) || 'GenericEvent';
    const eventId = (event.eventId as string) || crypto.randomUUID();

    logger.info({ eventType, eventId }, 'Publishing domain event to BullMQ Queue');

    await this.queue.add(eventType, event, {
      jobId: eventId,
      attempts: 5,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
    });
  }

  public async subscribe(eventType: string, handler: (event: Record<string, unknown>) => Promise<void>): Promise<void> {
    logger.info({ eventType }, 'Subscribing consumer worker to BullMQ Queue');

    new Worker(
      'payment-domain-events',
      async (job) => {
        if (job.name === eventType || eventType === '*') {
          await handler(job.data);
        }
      },
      { connection: this.redisConnection }
    );
  }
}
