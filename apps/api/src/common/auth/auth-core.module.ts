import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { AccountMailer } from './account-mailer';
import { createBetterAuth } from './better-auth';
import { OwnershipRepository } from './ownership.repository';
import { PasskeyAuthService } from './passkey-auth.service';
import { BETTER_AUTH, SessionService } from './session.service';
import { TokenUserRepository } from './token-user.repository';

/** Phần xác thực mà `AuthGuard` toàn cục cần. */
@Global()
@Module({
  providers: [
    OwnershipRepository,
    TokenUserRepository,
    SessionService,
    PasskeyAuthService,
    {
      provide: BETTER_AUTH,
      inject: [ConfigService, PrismaService, TokenUserRepository, AccountMailer],
      useFactory: (
        config: ConfigService<Env, true>,
        prisma: PrismaService,
        users: TokenUserRepository,
        mail: AccountMailer,
      ) => {
        const get = <Key extends keyof Env>(key: Key) => config.get(key, { infer: true });
        return createBetterAuth({
          env: {
            NODE_ENV: get('NODE_ENV'),
            AUTH_SECRET: get('AUTH_SECRET'),
            API_PUBLIC_URL: get('API_PUBLIC_URL'),
            CORS_ORIGINS: get('CORS_ORIGINS'),
            SESSION_COOKIE_DOMAIN: get('SESSION_COOKIE_DOMAIN'),
            SESSION_COOKIE_SAME_SITE: get('SESSION_COOKIE_SAME_SITE'),
          },
          prisma,
          users,
          mail,
        });
      },
    },
  ],
  exports: [OwnershipRepository, TokenUserRepository, SessionService, PasskeyAuthService],
})
export class AuthCoreModule {}
