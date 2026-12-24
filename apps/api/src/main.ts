import './instrument';
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import compress from '@fastify/compress';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import serveStatic from '@fastify/static';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { WsAdapter } from '@nestjs/platform-ws';
import { Logger as PinoLogger } from 'nestjs-pino';
import { AppModule } from './app.module';
import {
  Env,
  localPhotoDir,
  parseCorsOrigins,
  parseTrustedProxies,
  validateEnv,
} from './config/env';
import { buildLoggerOptions } from './config/logger';
import { setupSwagger } from './config/swagger';
import { LOCAL_PHOTO_PATH } from './infrastructure/storage/photo-store';

async function bootstrap(): Promise<void> {
  // Fastify cần giá trị này ngay khi tạo, trước khi ConfigModule chạy. `instrument` đã nạp `.env`.
  const env = validateEnv(process.env);

  const adapter = new FastifyAdapter({
    genReqId: () => randomUUID(),
    trustProxy: parseTrustedProxies(env.TRUSTED_PROXIES),
    logger: buildLoggerOptions(env),
  });

  const app = await NestFactory.create<NestFastifyApplication>(AppModule, adapter, {
    bufferLogs: true,
  });
  app.useLogger(app.get(PinoLogger));
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  app.setGlobalPrefix('api/v1');
  app.useWebSocketAdapter(new WsAdapter(app));
  app.enableShutdownHooks();
  await app.register(helmet);
  await app.register(compress, { threshold: 1024 });
  await app.register(cookie);
  await app.register(multipart);
  const photoDir = localPhotoDir(env);
  if (photoDir) {
    await mkdir(photoDir, { recursive: true });
    await app.register(serveStatic, {
      root: photoDir,
      prefix: LOCAL_PHOTO_PATH,
      decorateReply: false,
      index: false,
      immutable: true,
      maxAge: '365d',
    });
  }
  app.enableCors({
    origin: parseCorsOrigins(config.get('CORS_ORIGINS', { infer: true })),
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'],
    // Header theo dõi của Sentry làm mọi request phải hỏi trước. Hai giờ là mức Chrome cho phép.
    maxAge: 7200,
  });

  if (config.get('NODE_ENV', { infer: true }) !== 'production') {
    setupSwagger(app);
  }

  const port = config.get('PORT', { infer: true });
  await app.listen(port, '0.0.0.0');
  new Logger('Bootstrap').log(`API listening at http://localhost:${port}/api/v1`);
}

void bootstrap();
