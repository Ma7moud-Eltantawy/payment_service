import { PrismaService } from '../prisma.service';
import { IPaymentRepository } from '../../../domain/payment/repositories/payment.repository.interface';
import { Payment } from '../../../domain/payment/entities/payment.entity';
import { Money } from '../../../domain/payment/value-objects/money.vo';
import { IdempotencyKey } from '../../../domain/payment/value-objects/idempotency-key.vo';
import { PaymentStatusVO } from '../../../domain/payment/value-objects/payment-status.vo';
import { PaymentStatus } from '../../../domain/payment/enums/payment-status.enum';
import { PaymentProviderType } from '../../../domain/payment/enums/payment-provider.enum';
import { PaymentAttempt } from '../../../domain/payment/entities/payment-attempt.entity';
import { Refund, RefundStatus } from '../../../domain/payment/entities/refund.entity';
import { PaymentTransaction } from '../../../domain/payment/entities/payment-transaction.entity';
import { TransactionType } from '../../../domain/payment/enums/transaction-type.enum';
import { BaseDomainEvent } from '../../../domain/payment/events/base-domain-event';
import { PaymentStatus as PrismaPaymentStatus, PaymentProviderType as PrismaProviderType, TransactionType as PrismaTransactionType, RefundStatus as PrismaRefundStatus, WebhookProcessingStatus } from '@prisma/client';
import { logger } from '../../../shared/logger/pino-logger';

export class PrismaPaymentRepository implements IPaymentRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async findById(id: string): Promise<Payment | null> {
    const raw = await this.prisma.payment.findUnique({
      where: { id },
      include: {
        attempts: true,
        refunds: true,
        transactions: true,
      },
    });
    if (!raw) return null;
    return this.mapToDomain(raw);
  }

  public async findByIdempotencyKey(key: string): Promise<Payment | null> {
    const raw = await this.prisma.payment.findUnique({
      where: { idempotencyKey: key },
      include: {
        attempts: true,
        refunds: true,
        transactions: true,
      },
    });
    if (!raw) return null;
    return this.mapToDomain(raw);
  }

  public async findByProviderPaymentId(providerPaymentId: string): Promise<Payment | null> {
    const raw = await this.prisma.payment.findFirst({
      where: { providerPaymentId },
      include: {
        attempts: true,
        refunds: true,
        transactions: true,
      },
    });
    if (!raw) return null;
    return this.mapToDomain(raw);
  }

  public async findByOrderId(orderId: string): Promise<Payment[]> {
    const raws = await this.prisma.payment.findMany({
      where: { orderId },
      include: {
        attempts: true,
        refunds: true,
        transactions: true,
      },
    });
    return raws.map((r) => this.mapToDomain(r));
  }

  public async findByStatus(statuses: PaymentStatus[], limit = 100): Promise<Payment[]> {
    const prismaStatuses = statuses as PrismaPaymentStatus[];
    const raws = await this.prisma.payment.findMany({
      where: { status: { in: prismaStatuses } },
      take: limit,
      include: {
        attempts: true,
        refunds: true,
        transactions: true,
      },
      orderBy: { updatedAt: 'asc' },
    });
    return raws.map((r) => this.mapToDomain(r));
  }

  public async save(payment: Payment, outboxEvents?: BaseDomainEvent[]): Promise<Payment> {
    const paymentData = {
      id: payment.id,
      orderId: payment.orderId,
      customerId: payment.customerId,
      amount: payment.money.amount,
      currency: payment.money.currency,
      status: payment.status as PrismaPaymentStatus,
      provider: payment.provider as PrismaProviderType,
      providerPaymentId: payment.providerPaymentId,
      idempotencyKey: payment.idempotencyKey.value,
      description: payment.description,
      metadata: payment.metadata ? (payment.metadata as any) : undefined,
    };

    await this.prisma.$transaction(async (tx) => {
      // Upsert Payment
      await tx.payment.upsert({
        where: { id: payment.id },
        create: paymentData,
        update: {
          status: paymentData.status,
          providerPaymentId: paymentData.providerPaymentId,
          updatedAt: new Date(),
        },
      });

      // Upsert Payment Attempts
      for (const attempt of payment.attempts) {
        await tx.paymentAttempt.upsert({
          where: { id: attempt.id },
          create: {
            id: attempt.id,
            paymentId: payment.id,
            attemptNumber: attempt.attemptNumber,
            provider: attempt.provider as PrismaProviderType,
            providerPaymentId: attempt.providerPaymentId,
            status: attempt.status as PrismaPaymentStatus,
            rawResponse: attempt.rawResponse ? (attempt.rawResponse as any) : undefined,
            createdAt: attempt.createdAt,
          },
          update: {
            status: attempt.status as PrismaPaymentStatus,
            providerPaymentId: attempt.providerPaymentId,
            rawResponse: attempt.rawResponse ? (attempt.rawResponse as any) : undefined,
          },
        });
      }

      // Upsert Refunds
      for (const refund of payment.refunds) {
        await tx.refund.upsert({
          where: { id: refund.id },
          create: {
            id: refund.id,
            paymentId: payment.id,
            providerRefundId: refund.providerRefundId,
            amount: refund.amount.amount,
            currency: refund.amount.currency,
            status: refund.status as PrismaRefundStatus,
            reason: refund.reason,
            idempotencyKey: refund.idempotencyKey.value,
            createdAt: refund.createdAt,
          },
          update: {
            status: refund.status as PrismaRefundStatus,
            providerRefundId: refund.providerRefundId,
            updatedAt: new Date(),
          },
        });
      }

      // Upsert Ledger Transactions
      for (const transaction of payment.transactions) {
        await tx.paymentTransaction.upsert({
          where: { id: transaction.id },
          create: {
            id: transaction.id,
            paymentId: payment.id,
            type: transaction.type as PrismaTransactionType,
            amount: transaction.money.amount,
            currency: transaction.money.currency,
            providerTransactionId: transaction.providerTransactionId,
            status: transaction.status as PrismaPaymentStatus,
            metadata: transaction.metadata ? (transaction.metadata as any) : undefined,
            createdAt: transaction.createdAt,
          },
          update: {},
        });
      }

      // Save Transactional Outbox Events
      if (outboxEvents && outboxEvents.length > 0) {
        for (const event of outboxEvents) {
          await tx.outboxEvent.create({
            data: {
              id: event.eventId,
              aggregateType: 'Payment',
              aggregateId: event.aggregateId,
              eventType: event.eventType,
              payload: JSON.parse(JSON.stringify(event)),
              status: 'PENDING',
              availableAt: new Date(),
            },
          });
        }
      }
    });

    payment.clearDomainEvents();
    const updated = await this.findById(payment.id);
    return updated || payment;
  }

  public async saveWebhookEvent(data: {
    provider: string;
    externalEventId: string;
    eventType: string;
    paymentId?: string;
    payload: Record<string, unknown>;
  }): Promise<{ id: string; isDuplicate: boolean }> {
    try {
      const record = await this.prisma.paymentWebhookEvent.create({
        data: {
          provider: data.provider as PrismaProviderType,
          externalEventId: data.externalEventId,
          eventType: data.eventType,
          paymentId: data.paymentId,
          payload: data.payload as any,
          status: 'PENDING',
        },
      });
      return { id: record.id, isDuplicate: false };
    } catch (error: any) {
      if (error.code === 'P2002') {
        // Unique constraint violation (provider, externalEventId)
        const existing = await this.prisma.paymentWebhookEvent.findUnique({
          where: {
            provider_externalEventId: {
              provider: data.provider as PrismaProviderType,
              externalEventId: data.externalEventId,
            },
          },
        });
        return { id: existing?.id || 'duplicate', isDuplicate: true };
      }
      throw error;
    }
  }

  public async updateWebhookEventStatus(
    id: string,
    status: 'PROCESSED' | 'FAILED' | 'SKIPPED',
    errorMessage?: string
  ): Promise<void> {
    await this.prisma.paymentWebhookEvent.update({
      where: { id },
      data: {
        status: status as WebhookProcessingStatus,
        processedAt: new Date(),
        errorMessage,
      },
    });
  }

  public async isEventProcessed(eventId: string, consumerName: string): Promise<boolean> {
    const existing = await this.prisma.processedEvent.findFirst({
      where: { eventId, consumerName },
    });
    return !!existing;
  }

  public async markEventProcessed(eventId: string, consumerName: string): Promise<void> {
    await this.prisma.processedEvent.create({
      data: {
        eventId,
        consumerName,
      },
    });
  }

  private mapToDomain(raw: any): Payment {
    const attempts = (raw.attempts || []).map(
      (a: any) =>
        new PaymentAttempt({
          id: a.id,
          paymentId: a.paymentId,
          attemptNumber: a.attemptNumber,
          provider: a.provider as PaymentProviderType,
          providerPaymentId: a.providerPaymentId,
          status: a.status as PaymentStatus,
          rawResponse: a.rawResponse,
          createdAt: a.createdAt,
        })
    );

    const refunds = (raw.refunds || []).map(
      (r: any) =>
        new Refund({
          id: r.id,
          paymentId: r.paymentId,
          providerRefundId: r.providerRefundId,
          amount: new Money(r.amount, r.currency),
          status: r.status as RefundStatus,
          reason: r.reason,
          idempotencyKey: new IdempotencyKey(r.idempotencyKey),
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
        })
    );

    const transactions = (raw.transactions || []).map(
      (t: any) =>
        new PaymentTransaction({
          id: t.id,
          paymentId: t.paymentId,
          type: t.type as TransactionType,
          money: new Money(t.amount, t.currency),
          providerTransactionId: t.providerTransactionId,
          status: t.status as PaymentStatus,
          metadata: t.metadata,
          createdAt: t.createdAt,
        })
    );

    return new Payment({
      id: raw.id,
      orderId: raw.orderId,
      customerId: raw.customerId,
      money: new Money(raw.amount, raw.currency),
      status: new PaymentStatusVO(raw.status as PaymentStatus),
      provider: raw.provider as PaymentProviderType,
      providerPaymentId: raw.providerPaymentId,
      idempotencyKey: new IdempotencyKey(raw.idempotencyKey),
      description: raw.description,
      metadata: raw.metadata,
      attempts,
      refunds,
      transactions,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  }
}
