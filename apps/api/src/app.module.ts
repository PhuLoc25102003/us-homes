import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { LoggerModule } from 'nestjs-pino';
import { AuthCoreModule } from './common/auth/auth-core.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ApiRateLimitGuard } from './common/guards/api-rate-limit.guard';
import { AuthGuard } from './common/guards/auth.guard';
import { OwnershipGuard } from './common/guards/ownership.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { RequestIdInterceptor } from './common/interceptors/request-id.interceptor';
import { validateEnv, type Env } from './config/env';
import { buildLoggerOptions } from './config/logger';
import { AuditModule } from './infrastructure/audit/audit.module';
import { GeocodingModule } from './infrastructure/geocoding/geocoding.module';
import { LiveModule } from './infrastructure/live/live.module';
import { MailModule } from './infrastructure/mail/mail.module';
import { PrismaModule } from './infrastructure/prisma/prisma.module';
import { RedisModule } from './infrastructure/redis/redis.module';
import { StorageModule } from './infrastructure/storage/storage.module';
import { TurnstileModule } from './infrastructure/turnstile/turnstile.module';
import { WebCacheModule } from './infrastructure/web-cache/web-cache.module';
import { ActivityModule } from './modules/activity/activity.module';
import { AuthModule } from './modules/auth/auth.module';
import { FeatureFlagsModule } from './modules/feature-flags/feature-flags.module';
import { HealthModule } from './modules/health/health.module';
import { LeadsModule } from './modules/leads/leads.module';
import { ListingsModule } from './modules/listings/listings.module';
import { SavedHomesModule } from './modules/saved-homes/saved-homes.module';
import { SearchGroupsModule } from './modules/search-groups/search-groups.module';
import { SellerRequestsModule } from './modules/seller-requests/seller-requests.module';
import { AgentsModule } from './modules/agents/agents.module';
import { CalendarModule } from './modules/calendar/calendar.module';
import { BrokeragesModule } from './modules/brokerages/brokerages.module';
import { SavedSearchesModule } from './modules/saved-searches/saved-searches.module';
import { MlsModule } from './modules/mls/mls.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { UsersModule } from './modules/users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        // Trong request dùng logger của Fastify (có `reqId`), ngoài request dùng cùng cấu hình.
        useExisting: true as const,
        pinoHttp: buildLoggerOptions({ LOG_LEVEL: config.get('LOG_LEVEL', { infer: true }) }),
      }),
    }),
    ScheduleModule.forRoot(),
    PrismaModule,
    RedisModule,
    AuditModule,
    TurnstileModule,
    GeocodingModule,
    WebCacheModule,
    LiveModule,
    MailModule,
    StorageModule,
    AuthCoreModule,
    AuthModule,
    UsersModule,
    ActivityModule,
    ListingsModule,
    SavedHomesModule,
    SearchGroupsModule,
    LeadsModule,
    SellerRequestsModule,
    AgentsModule,
    BrokeragesModule,
    SavedSearchesModule,
    MlsModule,
    NotificationsModule,
    CalendarModule,
    HealthModule,
    FeatureFlagsModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    // Guard toàn cục chạy theo đúng thứ tự khai báo.
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: ApiRateLimitGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: OwnershipGuard },
    { provide: APP_INTERCEPTOR, useClass: RequestIdInterceptor },
  ],
})
export class AppModule {}
