import { PrismaService } from '../prisma.service';
import { IOutboxRepository, OutboxMessage } from '../../../domain/payment/repositories/outbox.repository.interface';

export class PrismaOutboxRepository implements IOutboxRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async fetchPendingEvents(limit = 50): Promise<OutboxMessage[]> {
    const rawEvents = await this.prisma.outboxEvent.findMany({
      where: {
        status: 'PENDING',
        availableAt: { lte: new Date() },
      },
      take: limit,
      orderBy: { createdAt: 'asc' },
    });

    return rawEvents.map((e) => ({
      id: e.id,
      aggregateType: e.aggregateType,
      aggregateId: e.aggregateId,
      eventType: e.eventType,
      payload: e.payload as Record<string, unknown>,
      status: e.status as 'PENDING' | 'PUBLISHED' | 'FAILED',
      attempts: e.attempts,
      availableAt: e.availableAt,
      createdAt: e.createdAt,
      publishedAt: e.publishedAt || undefined,
    }));
  }

  public async markAsPublished(id: string): Promise<void> {
    await this.prisma.outboxEvent.update({
      where: { id },
      data: {
        status: 'PUBLISHED',
        publishedAt: new Date(),
      },
    });
  }

  public async markAsFailed(id: string, errorMessage: string): Promise<void> {
    await this.prisma.outboxEvent.update({
      where: { id },
      data: {
        status: 'FAILED',
        attempts: { increment: 1 },
      },
    });
  }
}
