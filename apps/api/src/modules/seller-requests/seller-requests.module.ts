import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BrokeragesModule } from '../brokerages/brokerages.module';
import { SellerRequestsController } from './seller-requests.controller';
import { SellerRequestsRepository } from './seller-requests.repository';
import { SellerRequestsService } from './seller-requests.service';

@Module({
  imports: [AuthModule, BrokeragesModule],
  controllers: [SellerRequestsController],
  providers: [SellerRequestsService, SellerRequestsRepository],
  exports: [SellerRequestsService],
})
export class SellerRequestsModule {}
