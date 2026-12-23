import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { REDIS_CLIENT, type RedisClient } from '../../infrastructure/redis/redis-client';
import { OidcModule } from '../../infrastructure/oidc/oidc.module';
import { SharedThrottlerStorage } from '../../infrastructure/redis/shared-throttler.storage';
import { UsersDataModule } from '../users/users-data.module';
import { AUTH_THROTTLE_OPTIONS } from './auth-throttler.guard';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { DevicesController } from './devices.controller';
import { DevicesService } from './devices.service';
import { MfaController } from './mfa.controller';
import { MfaService } from './mfa.service';
import { OAuthFlowCookie } from './oauth-flow-cookie';
import { OAuthController } from './oauth.controller';
import { OAuthService } from './oauth.service';
import { PasskeysController } from './passkeys.controller';
import { PasskeysService } from './passkeys.service';

@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [REDIS_CLIENT],
      useFactory: (redis: RedisClient | null) => ({
        ...AUTH_THROTTLE_OPTIONS,
        storage: new SharedThrottlerStorage(redis),
      }),
    }),
    UsersDataModule,
    OidcModule,
  ],
  controllers: [
    AuthController,
    DevicesController,
    MfaController,
    OAuthController,
    PasskeysController,
  ],
  providers: [
    AuthService,
    DevicesService,
    MfaService,
    OAuthFlowCookie,
    OAuthService,
    PasskeysService,
  ],
})
export class AuthModule {}
