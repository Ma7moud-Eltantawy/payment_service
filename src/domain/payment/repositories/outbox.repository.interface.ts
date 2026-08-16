export interface OutboxMessage {
  id: string;
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  payload: Record<string, unknown>;
  status: 'PENDING' | 'PUBLISHED' | 'FAILED';
  attempts: number;
  availableAt: Date;
  createdAt: Date;
  publishedAt?: Date;
}

export interface IOutboxRepository {
  fetchPendingEvents(limit?: number): Promise<OutboxMessage[]>;
  markAsPublished(id: string): Promise<void>;
  markAsFailed(id: string, errorMessage: string): Promise<void>;
}
