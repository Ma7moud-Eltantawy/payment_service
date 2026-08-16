import { IPaymentRepository } from '../../../domain/payment/repositories/payment.repository.interface';
import { PaymentProvider } from '../ports/payment-provider.interface';
import { PaymentStatus } from '../../../domain/payment/enums/payment-status.enum';
import { logger } from '../../../shared/logger/pino-logger';

export interface ReconciliationReport {
  scannedCount: number;
  updatedCount: number;
  errorsCount: number;
  details: Array<{ paymentId: string; oldStatus: string; newStatus: string }>;
}

export class ReconcilePaymentsUseCase {
  constructor(
    private readonly paymentRepository: IPaymentRepository,
    private readonly paymentProvider: PaymentProvider
  ) {}

  public async execute(limit = 100): Promise<ReconciliationReport> {
    const pendingPayments = await this.paymentRepository.findByStatus(
      [PaymentStatus.INITIATED, PaymentStatus.PENDING, PaymentStatus.AUTHORIZED],
      limit
    );

    const report: ReconciliationReport = {
      scannedCount: pendingPayments.length,
      updatedCount: 0,
      errorsCount: 0,
      details: [],
    };

    logger.info({ scannedCount: report.scannedCount }, 'Starting scheduled payment reconciliation run');

    for (const payment of pendingPayments) {
      if (!payment.providerPaymentId) {
        continue;
      }

      try {
        const providerRes = await this.paymentProvider.getPayment(payment.providerPaymentId);
        const oldStatus = payment.status;

        let statusChanged = false;
        if (providerRes.status === PaymentStatus.PAID && oldStatus !== PaymentStatus.PAID) {
          payment.markAsPaid(providerRes.providerPaymentId);
          statusChanged = true;
        } else if (providerRes.status === PaymentStatus.AUTHORIZED && oldStatus !== PaymentStatus.AUTHORIZED) {
          payment.markAsAuthorized(providerRes.providerPaymentId);
          statusChanged = true;
        } else if (providerRes.status === PaymentStatus.FAILED && oldStatus !== PaymentStatus.FAILED) {
          payment.markAsFailed('Reconciliation sync: provider marked payment as failed');
          statusChanged = true;
        }

        if (statusChanged) {
          await this.paymentRepository.save(payment, [...payment.domainEvents]);
          report.updatedCount++;
          report.details.push({
            paymentId: payment.id,
            oldStatus,
            newStatus: payment.status,
          });
          logger.info(
            { paymentId: payment.id, oldStatus, newStatus: payment.status },
            'Reconciliation resolved payment status mismatch'
          );
        }
      } catch (err: unknown) {
        report.errorsCount++;
        logger.error({ err, paymentId: payment.id }, 'Error reconciling payment with provider');
      }
    }

    logger.info({ report }, 'Payment reconciliation run completed');
    return report;
  }
}
