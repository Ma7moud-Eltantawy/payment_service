import { Request } from 'express';

export interface AuthenticatedUser {
  userId: string;
  roles: string[];
  serviceId?: string;
  isService?: boolean;
}

export interface CustomRequest extends Request {
  correlationId?: string;
  requestId?: string;
  user?: AuthenticatedUser;
  idempotencyKey?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
