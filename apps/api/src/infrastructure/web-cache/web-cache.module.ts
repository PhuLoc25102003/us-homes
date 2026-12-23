import { Global, Module } from '@nestjs/common';
import { WebCacheService } from './web-cache.service';

@Global()
@Module({ providers: [WebCacheService], exports: [WebCacheService] })
export class WebCacheModule {}
