import { PaymentStatus } from '../enums/payment-status.enum';
import { InvalidStateTransitionError } from '../errors/invalid-state-transition.error';

export class PaymentStatusVO {
  public readonly value: PaymentStatus;

  constructor(value: PaymentStatus) {
    this.value = value;
  }

  // Precedence order for detecting out-of-order updates (higher = more advanced state)
  private static readonly STATE_PRECEDENCE: Record<PaymentStatus, number> = {
    [PaymentStatus.CREATED]: 0,
    [PaymentStatus.INITIATED]: 1,
    [PaymentStatus.PENDING]: 2,
    [PaymentStatus.AUTHORIZED]: 3,
    [PaymentStatus.PAID]: 4,
    [PaymentStatus.CAPTURED]: 4,
    [PaymentStatus.REFUND_PENDING]: 5,
    [PaymentStatus.PARTIALLY_REFUNDED]: 6,
    [PaymentStatus.REFUNDED]: 7,
    [PaymentStatus.FAILED]: 10,
    [PaymentStatus.CANCELLED]: 10,
    [PaymentStatus.VOIDED]: 10,
    [PaymentStatus.EXPIRED]: 10,
  };

  private static readonly ALLOWED_TRANSITIONS: Record<PaymentStatus, PaymentStatus[]> = {
    [PaymentStatus.CREATED]: [PaymentStatus.INITIATED, PaymentStatus.CANCELLED, PaymentStatus.FAILED],
    [PaymentStatus.INITIATED]: [PaymentStatus.PENDING, PaymentStatus.AUTHORIZED, PaymentStatus.PAID, PaymentStatus.FAILED, PaymentStatus.CANCELLED, PaymentStatus.EXPIRED],
    [PaymentStatus.PENDING]: [PaymentStatus.AUTHORIZED, PaymentStatus.PAID, PaymentStatus.FAILED, PaymentStatus.CANCELLED, PaymentStatus.EXPIRED],
    [PaymentStatus.AUTHORIZED]: [PaymentStatus.CAPTURED, PaymentStatus.VOIDED, PaymentStatus.EXPIRED, PaymentStatus.REFUND_PENDING],
    [PaymentStatus.PAID]: [PaymentStatus.REFUND_PENDING, PaymentStatus.PARTIALLY_REFUNDED, PaymentStatus.REFUNDED],
    [PaymentStatus.CAPTURED]: [PaymentStatus.REFUND_PENDING, PaymentStatus.PARTIALLY_REFUNDED, PaymentStatus.REFUNDED],
    [PaymentStatus.REFUND_PENDING]: [PaymentStatus.PARTIALLY_REFUNDED, PaymentStatus.REFUNDED, PaymentStatus.PAID, PaymentStatus.CAPTURED],
    [PaymentStatus.PARTIALLY_REFUNDED]: [PaymentStatus.REFUND_PENDING, PaymentStatus.REFUNDED],
    [PaymentStatus.REFUNDED]: [],
    [PaymentStatus.FAILED]: [PaymentStatus.INITIATED], // Allow retry attempt
    [PaymentStatus.CANCELLED]: [PaymentStatus.INITIATED], // Allow retry attempt
    [PaymentStatus.VOIDED]: [],
    [PaymentStatus.EXPIRED]: [PaymentStatus.INITIATED], // Allow retry attempt
  };

  public canTransitionTo(targetStatus: PaymentStatus): boolean {
    const allowed = PaymentStatusVO.ALLOWED_TRANSITIONS[this.value] || [];
    return allowed.includes(targetStatus);
  }

  public transitionTo(targetStatus: PaymentStatus): PaymentStatusVO {
    if (this.value === targetStatus) {
      return this; // No-op for identical state
    }

    // Check precedence to detect out-of-order/stale events
    const currentPrecedence = PaymentStatusVO.STATE_PRECEDENCE[this.value];
    const targetPrecedence = PaymentStatusVO.STATE_PRECEDENCE[targetStatus];

    // If current state is terminal or of higher precedence (e.g. PAID -> PENDING), reject regression
    if (this.isTerminal() && !this.canTransitionTo(targetStatus)) {
      throw new InvalidStateTransitionError(this.value, targetStatus, 'Current state is terminal');
    }

    if (currentPrecedence >= targetPrecedence && targetPrecedence < 4) {
      // Stale/out-of-order event trying to regression non-final state
      throw new InvalidStateTransitionError(this.value, targetStatus, 'Out-of-order or duplicate stale state transition rejected');
    }

    if (!this.canTransitionTo(targetStatus)) {
      throw new InvalidStateTransitionError(this.value, targetStatus);
    }

    return new PaymentStatusVO(targetStatus);
  }

  public isTerminal(): boolean {
    return [
      PaymentStatus.REFUNDED,
      PaymentStatus.VOIDED,
    ].includes(this.value);
  }

  public isSuccessful(): boolean {
    return [
      PaymentStatus.PAID,
      PaymentStatus.CAPTURED,
      PaymentStatus.PARTIALLY_REFUNDED,
      PaymentStatus.REFUNDED,
    ].includes(this.value);
  }

  public equals(other: PaymentStatusVO): boolean {
    return this.value === other.value;
  }
}
