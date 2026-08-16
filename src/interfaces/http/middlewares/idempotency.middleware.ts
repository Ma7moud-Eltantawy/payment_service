import { Response, NextFunction } from 'express';
import { CustomRequest } from '../../../shared/types';
import { BadRequestError } from '../../../shared/errors/application.error';

export const idempotencyHeaderMiddleware = (req: CustomRequest, _res: Response, next: NextFunction): void => {
  const headerKey = req.headers['idempotency-key'] || req.headers['x-idempotency-key'];
  if (headerKey && typeof headerKey === 'string') {
    req.idempotencyKey = headerKey.trim();
  }

  // If body already has idempotencyKey, copy to request property
  if (!req.idempotencyKey && req.body && req.body.idempotencyKey) {
    req.idempotencyKey = req.body.idempotencyKey;
  }

  if (req.method === 'POST' && req.path === '/payments' && !req.idempotencyKey) {
    throw new BadRequestError('Missing mandatory Idempotency-Key header or property in POST /payments request.');
  }

  next();
};
