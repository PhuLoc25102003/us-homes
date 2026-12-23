import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OIDC_PROVIDERS, readOidcProviders } from './oidc-providers';
import { OidcService } from './oidc.service';

@Module({
  providers: [
    { provide: OIDC_PROVIDERS, inject: [ConfigService], useFactory: readOidcProviders },
    OidcService,
  ],
  exports: [OidcService],
})
export class OidcModule {}
