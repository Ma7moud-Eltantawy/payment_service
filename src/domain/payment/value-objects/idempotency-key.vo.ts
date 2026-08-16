import { PaymentDomainError } from '../errors/payment-domain.error';

export class IdempotencyKey {
  public readonly value: string;

  constructor(value: string) {
    if (!value || typeof value !== 'string') {
      throw new PaymentDomainError('Idempotency key must be a non-empty string.');
    }
    const trimmed = value.trim();
    if (trimmed.length < 8 || trimmed.length > 255) {
      throw new PaymentDomainError('Idempotency key must be between 8 and 255 characters.');
    }
    this.value = trimmed;
  }

  public equals(other: IdempotencyKey): boolean {
    return this.value === other.value;
  }
}
