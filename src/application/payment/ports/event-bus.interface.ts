import { BaseDomainEvent } from '../../../domain/payment/events/base-domain-event';

export interface IEventBus {
  publish(event: BaseDomainEvent | Record<string, unknown>): Promise<void>;
  subscribe(eventType: string, handler: (event: Record<string, unknown>) => Promise<void>): Promise<void>;
}
