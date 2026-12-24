import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BrokeragesModule } from '../brokerages/brokerages.module';
import { ListingsModule } from '../listings/listings.module';
import { MySalesController } from './my-sales.controller';
import { SalesRepository } from './sales.repository';
import { SalesService } from './sales.service';
import { SellerRequestsController } from './seller-requests.controller';
import { SellerRequestsRepository } from './seller-requests.repository';
import { SellerRequestsService } from './seller-requests.service';

@Module({
  imports: [AuthModule, BrokeragesModule, ListingsModule],
  controllers: [SellerRequestsController, MySalesController],
  providers: [SellerRequestsService, SellerRequestsRepository, SalesService, SalesRepository],
  exports: [SellerRequestsService],
})
export class SellerRequestsModule {}
