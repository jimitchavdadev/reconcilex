import { Controller, Get, Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { PrismaModule } from './prisma.module';
import { ReconcileController } from './reconcile.controller';
import { ReconcileService } from './reconcile.service';

@Controller('health')
class HealthController {
  @Get()
  check() {
    return { status: 'ok', service: 'reconcilex-api' };
  }
}

@Module({
  imports: [
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST ?? '127.0.0.1',
        port: Number(process.env.REDIS_PORT ?? 16506),
      },
    }),
    PrismaModule,
  ],
  controllers: [HealthController, ReconcileController],
  providers: [ReconcileService],
})
export class AppModule {}
