import { randomUUID } from 'node:crypto';
import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import type { ModuleMetadata } from '@nestjs/common';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { WsAdapter } from '@nestjs/platform-ws';
import { Test } from '@nestjs/testing';
import type { FastifyServerOptions } from 'fastify';
import { AppModule } from '../../src/app.module';
import { GeocodingService } from '../../src/infrastructure/geocoding/geocoding.service';
import { OIDC_PROVIDERS, type OidcProviders } from '../../src/infrastructure/oidc/oidc-providers';
import { accountMail, loginCodeMail } from '../../src/infrastructure/mail/account-mails';
import { MailService, type Mail } from '../../src/infrastructure/mail/mail.service';
import type { PhotoStore } from '../../src/infrastructure/storage/photo-store';
import { PHOTO_STORE } from '../../src/infrastructure/storage/storage.service';
import { WebCacheService } from '../../src/infrastructure/web-cache/web-cache.service';
import { REDIS_CLIENT, type RedisClient } from '../../src/infrastructure/redis/redis-client';

/**
 * Dựng AppModule thật, kèm guard, filter và database test.
 * Mặc định không có Redis; truyền `redis` để bật. Dịch vụ ngoài luôn là bản giả, test không ra mạng.
 * Tin proxy ở loopback để test giả lập nhiều IP bằng `X-Forwarded-For`.
 */
export async function createTestApp(
  extra: Pick<ModuleMetadata, 'controllers'> = {},
  adapterOptions: Pick<FastifyServerOptions, 'loggerInstance'> = {},
  {
    redis = null,
    geocoding = { locate: () => Promise.resolve(null) },
    webCache = { refresh: () => Promise.resolve() },
    oidc = {},
    outbox = [],
    photoStore,
  }: {
    redis?: RedisClient | null;
    geocoding?: Pick<GeocodingService, 'locate'>;
    webCache?: Pick<WebCacheService, 'refresh'>;
    oidc?: OidcProviders;
    /** Nhận mọi mail mà app gửi. */
    outbox?: Mail[];
    /** Mặc định không có kho ảnh. */
    photoStore?: PhotoStore;
  } = {},
): Promise<NestFastifyApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule], ...extra })
    .overrideProvider(REDIS_CLIENT)
    .useValue(redis)
    .overrideProvider(GeocodingService)
    .useValue(geocoding)
    .overrideProvider(WebCacheService)
    .useValue(webCache)
    .overrideProvider(OIDC_PROVIDERS)
    .useValue(oidc)
    .overrideProvider(PHOTO_STORE)
    .useValue(photoStore ?? null)
    .overrideProvider(MailService)
    .useValue({
      sendAccountMail: (...args: Parameters<typeof accountMail>) =>
        void outbox.push(accountMail(...args)),
      sendLoginCode: (...args: Parameters<typeof loginCodeMail>) =>
        void outbox.push(loginCodeMail(...args)),
      send: (mail: Mail) => void outbox.push(mail),
      deliver: (mail: Mail) => Promise.resolve(void outbox.push(mail)),
    })
    .compile();

  const adapter = new FastifyAdapter({
    genReqId: () => randomUUID(),
    trustProxy: 'loopback',
    ...adapterOptions,
  });

  const app = moduleRef.createNestApplication<NestFastifyApplication>(adapter, { logger: false });
  app.setGlobalPrefix('api/v1');
  app.useWebSocketAdapter(new WsAdapter(app));
  await app.register(cookie);
  await app.register(multipart);
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}
