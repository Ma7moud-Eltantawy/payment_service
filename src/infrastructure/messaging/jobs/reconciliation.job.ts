import { ReconcilePaymentsUseCase } from '../../../application/payment/use-cases/reconcile-payments.use-case';
import { logger } from '../../../shared/logger/pino-logger';

export class ReconciliationJob {
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly reconcilePaymentsUseCase: ReconcilePaymentsUseCase,
    private readonly intervalMs = 15 * 60 * 1000 // Every 15 minutes by default
  ) {}

  public start(): void {
    logger.info({ intervalMs: this.intervalMs }, 'Starting scheduled Payment Reconciliation Job runner.');
    this.timer = setInterval(() => this.runJob(), this.intervalMs);
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
    logger.info('Stopped Payment Reconciliation Job runner.');
  }

  public async runJob(): Promise<void> {
    try {
      const report = await this.reconcilePaymentsUseCase.execute();
      logger.info({ report }, 'Reconciliation job executed successfully');
    } catch (error) {
      logger.error({ error }, 'Error executing reconciliation job');
    }
  }
}
