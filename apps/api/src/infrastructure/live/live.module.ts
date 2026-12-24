import { Global, Module } from '@nestjs/common';
import { LiveGateway } from './live.gateway';
import { LiveService } from './live.service';

@Global()
@Module({ providers: [LiveService, LiveGateway], exports: [LiveService] })
export class LiveModule {}
