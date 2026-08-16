import { Response, NextFunction } from 'express';
import { CustomRequest } from '../../../shared/types';
import { UnauthorizedError, ForbiddenError } from '../../../shared/errors/application.error';
import { config } from '../../../shared/config/environment';

export const serviceAuthMiddleware = (req: CustomRequest, _res: Response, next: NextFunction): void => {
  const serviceToken = req.headers['x-service-api-key'] || req.headers['x-api-key'];
  const userClaimsHeader = req.headers['x-user-claims'];

  // 1. Check Service-to-Service trusted token
  if (serviceToken === config.security.serviceApiSecret) {
    req.user = {
      userId: 'service-account',
      roles: ['SERVICE'],
      isService: true,
    };
    return next();
  }

  // 2. Check Gateway User Claims Header
  if (userClaimsHeader) {
    try {
      const claims = JSON.parse(userClaimsHeader as string);
      req.user = {
        userId: claims.sub || claims.userId,
        roles: claims.roles || ['USER'],
        isService: false,
      };
      return next();
    } catch {
      throw new UnauthorizedError('Invalid user claims header JSON from Gateway');
    }
  }

  // 3. Fallback for local development
  if (config.env === 'development') {
    req.user = {
      userId: 'dev-user-id',
      roles: ['USER', 'ADMIN'],
      isService: false,
    };
    return next();
  }

  throw new UnauthorizedError('Missing authentication credentials or service token');
};

export const authorizePaymentOwner = (req: CustomRequest, customerId: string): void => {
  if (!req.user) {
    throw new UnauthorizedError('User authentication context missing');
  }

  if (req.user.isService || req.user.roles.includes('ADMIN')) {
    return; // Services and Admins bypass ownership check
  }

  if (req.user.userId !== customerId) {
    throw new ForbiddenError('Resource access denied: You cannot access or modify a payment belonging to another customer.');
  }
};
