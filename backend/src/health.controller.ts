import { Controller, Get, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import Redis from 'ioredis';
import { PrismaService } from './prisma.module';

@Controller('health')
export class HealthController implements OnModuleDestroy {
  private readonly redis: Redis;

  constructor(private readonly prisma: PrismaService) {
    this.redis = new Redis({
      host: process.env.REDIS_HOST ?? '127.0.0.1',
      port: Number(process.env.REDIS_PORT ?? 16506),
      lazyConnect: true,
      connectTimeout: 2000,
      maxRetriesPerRequest: 1,
    });
    this.redis.on('error', () => undefined);
  }

  async onModuleDestroy() {
    try {
      await this.redis.quit();
    } catch {
      this.redis.disconnect();
    }
  }

  @Get()
  async check() {
    let database = 'down';
    let redis = 'down';

    try {
      await this.prisma.$queryRaw`SELECT 1`;
      database = 'up';
    } catch {
      database = 'down';
    }

    try {
      const pong = await this.redis.ping();
      if (pong === 'PONG') redis = 'up';
    } catch {
      redis = 'down';
    }

    const payload = {
      status: database === 'up' && redis === 'up' ? 'ok' : 'degraded',
      service: 'reconcilex-api',
      database,
      redis,
    };

    if (payload.status !== 'ok') {
      throw new ServiceUnavailableException(payload);
    }
    return payload;
  }
}
