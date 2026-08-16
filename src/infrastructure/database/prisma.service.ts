import { PrismaClient } from '@prisma/client';
import { logger } from '../../shared/logger/pino-logger';

export class PrismaService extends PrismaClient {
  private static instance: PrismaService;

  private constructor() {
    super({
      log: [
        { emit: 'event', level: 'query' },
        { emit: 'stdout', level: 'error' },
        { emit: 'stdout', level: 'info' },
        { emit: 'stdout', level: 'warn' },
      ],
    });
  }

  public static getInstance(): PrismaService {
    if (!PrismaService.instance) {
      PrismaService.instance = new PrismaService();
    }
    return PrismaService.instance;
  }

  public async connect(): Promise<void> {
    try {
      await this.$connect();
      logger.info('Connected successfully to PostgreSQL Payment Database via Prisma ORM.');
    } catch (error) {
      logger.error({ error }, 'Failed to connect to PostgreSQL Payment Database.');
      throw error;
    }
  }

  public async disconnect(): Promise<void> {
    await this.$disconnect();
    logger.info('Disconnected from PostgreSQL Payment Database.');
  }
}
