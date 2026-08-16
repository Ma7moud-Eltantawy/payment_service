import { PaymentDomainError } from '../errors/payment-domain.error';

export class Money {
  public readonly amount: number; // Minor units (e.g., 10050 for 100.50 SAR)
  public readonly currency: string;

  constructor(amount: number, currency = 'SAR') {
    if (!Number.isInteger(amount)) {
      throw new PaymentDomainError(`Money amount must be an integer in minor units. Received: ${amount}`);
    }
    if (amount < 0) {
      throw new PaymentDomainError(`Money amount cannot be negative. Received: ${amount}`);
    }
    if (!currency || currency.trim().length !== 3) {
      throw new PaymentDomainError(`Invalid currency code: ${currency}. Must be a 3-letter ISO code.`);
    }

    this.amount = amount;
    this.currency = currency.toUpperCase();
  }

  public add(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.amount + other.amount, this.currency);
  }

  public subtract(other: Money): Money {
    this.assertSameCurrency(other);
    if (this.amount < other.amount) {
      throw new PaymentDomainError(`Cannot subtract ${other.amount} from ${this.amount}: result would be negative.`);
    }
    return new Money(this.amount - other.amount, this.currency);
  }

  public isGreaterThan(other: Money): boolean {
    this.assertSameCurrency(other);
    return this.amount > other.amount;
  }

  public equals(other: Money): boolean {
    return this.amount === other.amount && this.currency === other.currency;
  }

  private assertSameCurrency(other: Money): void {
    if (this.currency !== other.currency) {
      throw new PaymentDomainError(`Currency mismatch: ${this.currency} vs ${other.currency}`);
    }
  }

  public toMajorUnits(): number {
    return this.amount / 100;
  }

  public toString(): string {
    return `${this.toMajorUnits().toFixed(2)} ${this.currency}`;
  }
}
