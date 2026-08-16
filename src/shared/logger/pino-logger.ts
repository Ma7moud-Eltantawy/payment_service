import pino from 'pino';
import { config } from '../config/environment';

export const logger = pino({
  level: config.logLevel,
  transport:
    config.env === 'development'
      ? {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
          },
        }
      : undefined,
  base: {
    service: 'payment-microservice',
    env: config.env,
  },
  redact: {
    paths: [
      'req.headers.authorization',
      'headers.authorization',
      'password',
      'cvv',
      'cardNumber',
      'apiKey',
      'moyasarApiKey',
      'payload.source.number',
      'payload.source.cvc',
    ],
    remove: true,
  },
});
