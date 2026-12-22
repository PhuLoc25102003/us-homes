import { Module } from '@nestjs/common';
import { BrokeragesModule } from '../brokerages/brokerages.module';
import { FeatureFlagsModule } from '../feature-flags/feature-flags.module';
import { ListingsModule } from '../listings/listings.module';
import { MlsSyncRepository } from './mls-sync.repository';
import { MlsSyncService } from './mls-sync.service';

@Module({
  imports: [BrokeragesModule, FeatureFlagsModule, ListingsModule],
  providers: [MlsSyncService, MlsSyncRepository],
})
export class MlsModule {}
