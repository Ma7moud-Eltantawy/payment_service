import { describe, it, expect } from 'vitest';
import { PaymentStatusVO } from '../../../src/domain/payment/value-objects/payment-status.vo';
import { PaymentStatus } from '../../../src/domain/payment/enums/payment-status.enum';
import { InvalidStateTransitionError } from '../../../src/domain/payment/errors/invalid-state-transition.error';

describe('PaymentStatusVO & State Machine', () => {
  it('should allow valid transitions CREATED -> INITIATED -> PENDING -> PAID', () => {
    let vo = new PaymentStatusVO(PaymentStatus.CREATED);
    vo = vo.transitionTo(PaymentStatus.INITIATED);
    expect(vo.value).toBe(PaymentStatus.INITIATED);

    vo = vo.transitionTo(PaymentStatus.PENDING);
    expect(vo.value).toBe(PaymentStatus.PENDING);

    vo = vo.transitionTo(PaymentStatus.PAID);
    expect(vo.value).toBe(PaymentStatus.PAID);
  });

  it('should reject state regression from PAID to PENDING (Out-of-order webhook)', () => {
    const paidVO = new PaymentStatusVO(PaymentStatus.PAID);
    expect(() => paidVO.transitionTo(PaymentStatus.PENDING)).toThrow(InvalidStateTransitionError);
  });

  it('should reject invalid transition CREATED -> REFUNDED', () => {
    const createdVO = new PaymentStatusVO(PaymentStatus.CREATED);
    expect(() => createdVO.transitionTo(PaymentStatus.REFUNDED)).toThrow(InvalidStateTransitionError);
  });
});
