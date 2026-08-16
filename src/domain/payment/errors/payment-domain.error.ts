import { ApplicationError } from '../../../shared/errors/application.error';

export class PaymentDomainError extends ApplicationError {
  constructor(message: string, code = 'PAYMENT_DOMAIN_ERROR', details?: unknown) {
    super(message, 400, code, details);
  }
}
