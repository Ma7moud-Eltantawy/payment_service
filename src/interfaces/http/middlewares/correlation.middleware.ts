import { Response, NextFunction } from 'express';
import { CustomRequest } from '../../../shared/types';

export const correlationMiddleware = (req: CustomRequest, res: Response, next: NextFunction): void => {
  const correlationId = (req.headers['x-correlation-id'] as string) || crypto.randomUUID();
  const requestId = (req.headers['x-request-id'] as string) || crypto.randomUUID();

  req.correlationId = correlationId;
  req.requestId = requestId;

  res.setHeader('X-Correlation-ID', correlationId);
  res.setHeader('X-Request-ID', requestId);

  next();
};
