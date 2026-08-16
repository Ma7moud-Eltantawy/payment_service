import { PaymentStatus } from '../enums/payment-status.enum';
import { PaymentDomainError } from './payment-domain.error';

export class InvalidStateTransitionError extends PaymentDomainError {
  constructor(currentStatus: PaymentStatus, targetStatus: PaymentStatus, reason?: string) {
    const msg = `Cannot transition payment state from ${currentStatus} to ${targetStatus}${reason ? `: ${reason}` : ''}`;
    super(msg, 'INVALID_STATE_TRANSITION', { currentStatus, targetStatus });
  }
}
