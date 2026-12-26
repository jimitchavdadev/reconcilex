import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app.module';

function parseAllowedOrigins(): string[] {
  const raw =
    process.env.CORS_ORIGINS ??
    'http://127.0.0.1:13206,http://localhost:13206,http://127.0.0.1:29106,http://localhost:29106';
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const allowedOrigins = parseAllowedOrigins();

  app.setGlobalPrefix('api');
  app.use(helmet());
  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  const port = Number(process.env.API_PORT ?? 14206);
  await app.listen(port);
  console.log(`ReconcileX API listening on http://127.0.0.1:${port}/api`);
}
void bootstrap();
