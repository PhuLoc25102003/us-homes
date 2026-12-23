import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BrokeragesModule } from '../brokerages/brokerages.module';
import { SellerRequestsModule } from '../seller-requests/seller-requests.module';
import { LeadsController } from './leads.controller';
import { LeadsRepository } from './leads.repository';
import { LeadsService } from './leads.service';

@Module({
  imports: [AuthModule, BrokeragesModule, SellerRequestsModule],
  controllers: [LeadsController],
  providers: [LeadsService, LeadsRepository],
})
export class LeadsModule {}
