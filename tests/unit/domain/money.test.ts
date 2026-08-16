import { describe, it, expect } from 'vitest';
import { Money } from '../../../src/domain/payment/value-objects/money.vo';
import { PaymentDomainError } from '../../../src/domain/payment/errors/payment-domain.error';

describe('Money Value Object', () => {
  it('should create valid Money in minor units', () => {
    const m = new Money(10050, 'SAR');
    expect(m.amount).toBe(10050);
    expect(m.currency).toBe('SAR');
    expect(m.toMajorUnits()).toBe(100.5);
    expect(m.toString()).toBe('100.50 SAR');
  });

  it('should throw error when amount is float/decimal', () => {
    expect(() => new Money(100.5, 'SAR')).toThrow(PaymentDomainError);
  });

  it('should throw error when amount is negative', () => {
    expect(() => new Money(-500, 'SAR')).toThrow(PaymentDomainError);
  });

  it('should add money with same currency', () => {
    const m1 = new Money(1000, 'SAR');
    const m2 = new Money(500, 'SAR');
    const result = m1.add(m2);
    expect(result.amount).toBe(1500);
  });

  it('should subtract money correctly', () => {
    const m1 = new Money(1000, 'SAR');
    const m2 = new Money(400, 'SAR');
    const result = m1.subtract(m2);
    expect(result.amount).toBe(600);
  });

  it('should throw when subtracting greater amount', () => {
    const m1 = new Money(500, 'SAR');
    const m2 = new Money(1000, 'SAR');
    expect(() => m1.subtract(m2)).toThrow(PaymentDomainError);
  });
});
