import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { AppModule, ObserveInstrument } from './app.module.js';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { RequestHandler } from 'express';

const require = createRequire(import.meta.url);
const helmet = require('helmet') as (options: { crossOriginResourcePolicy: { policy: 'cross-origin' } }) => RequestHandler;

async function bootstrap() {
  if (!process.env.VERCEL) await mkdir(resolve(process.cwd(), 'data'), { recursive: true });
  const useBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
  if (!process.env.VERCEL && !useBlob) await mkdir(resolve(process.cwd(), 'uploads'), { recursive: true });
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    instrument: ObserveInstrument,
    abortOnError: false,
  });
  app.set('trust proxy', 1);
  const config = app.get(ConfigService);
  const origins = (config.get<string>('CORS_ORIGINS') ?? 'http://localhost:3000,http://localhost:5173').split(',').map((origin) => origin.trim());
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.enableCors({ origin: origins, credentials: false, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], allowedHeaders: ['Content-Type', 'Authorization'] });
  app.setGlobalPrefix('api/v1');
  if (!process.env.VERCEL && !useBlob) app.useStaticAssets(resolve(process.cwd(), 'uploads'), { prefix: '/uploads/' });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
  const swagger = new DocumentBuilder().setTitle('ANAHION API').setDescription('API privada del panel y catálogo público de ANAHION').setVersion('1.0').addBearerAuth().build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, swagger));
  const port = Number(process.env.PORT ?? config.get<string>('PORT') ?? (process.env.VERCEL ? 3000 : 4000));
  if (!Number.isInteger(port) || port < 1 || port > 65_535) throw new Error('PORT debe ser un puerto válido.');
  await app.listen(port);
}

try {
  await bootstrap();
} catch (error) {
  console.error('[anahion-api] Error durante el arranque de NestJS:', error);
  throw error;
}
