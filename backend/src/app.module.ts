import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { AuthController } from './auth/auth.controller';
import { JwtAuthGuard, RolesGuard } from './auth/auth.guard';
import { AuthService } from './auth/auth.service';
import { HealthController } from './health.controller';
import { PrismaModule } from './prisma.module';
import { ReconcileController } from './reconcile.controller';
import { RECONCILE_QUEUE, ReconcileProcessor, ReconcileQueueService } from './reconcile.queue';
import { ReconcileService } from './reconcile.service';

@Module({
  imports: [
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST ?? '127.0.0.1',
        port: Number(process.env.REDIS_PORT ?? 16506),
      },
    }),
    BullModule.registerQueue({ name: RECONCILE_QUEUE }),
    PrismaModule,
  ],
  controllers: [HealthController, AuthController, ReconcileController],
  providers: [AuthService, JwtAuthGuard, RolesGuard, ReconcileService, ReconcileQueueService, ReconcileProcessor],
})
export class AppModule {}
