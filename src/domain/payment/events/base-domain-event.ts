export abstract class BaseDomainEvent {
  public readonly eventId: string;
  public readonly occurredAt: Date;
  public abstract readonly eventType: string;
  public abstract readonly aggregateId: string;

  constructor(eventId?: string, occurredAt?: Date) {
    this.eventId = eventId || crypto.randomUUID();
    this.occurredAt = occurredAt || new Date();
  }
}
