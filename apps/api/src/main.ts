import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser = require('cookie-parser');
import { AppModule } from './app.module';
import { assertInstallationLicense } from './license/installation-license';

async function bootstrap() {
  assertInstallationLicense();
  const app = await NestFactory.create(AppModule);
  const configuredOrigins = (process.env.WEB_ORIGINS ?? process.env.WEB_ORIGIN ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const allowedOrigins = new Set([
    ...configuredOrigins,
    ...(process.env.NODE_ENV === 'production'
      ? configuredOrigins.length === 0
        ? ['http://localhost:3010']
        : []
      : ['http://localhost:3000', 'http://localhost:3010']),
  ]);
  app.use(cookieParser());
  app.setGlobalPrefix('api/v1');
  app.enableCors({
    origin: [...allowedOrigins],
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  await app.listen(Number(process.env.API_PORT ?? 3011));
}

void bootstrap();
