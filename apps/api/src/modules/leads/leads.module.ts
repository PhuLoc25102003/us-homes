import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BrokeragesModule } from '../brokerages/brokerages.module';
import { SellerRequestsModule } from '../seller-requests/seller-requests.module';
import { HomeOffersController } from './home-offers.controller';
import { HomeSetsRepository } from './home-sets.repository';
import { HomeSetsService } from './home-sets.service';
import { LeadRepliesRepository } from './lead-replies.repository';
import { LeadRepliesService } from './lead-replies.service';
import { LeadsController } from './leads.controller';
import { LeadsRepository } from './leads.repository';
import { LeadsService } from './leads.service';
import { SavedRepliesController } from './saved-replies.controller';
import { SavedRepliesRepository } from './saved-replies.repository';
import { SavedRepliesService } from './saved-replies.service';
import { ReceivedHomesController, SentMessagesController } from './sent-messages.controller';
import { TourRepliesController } from './tour-replies.controller';
import { ToursRepository } from './tours.repository';
import { ToursService } from './tours.service';

@Module({
  imports: [AuthModule, BrokeragesModule, SellerRequestsModule],
  controllers: [
    LeadsController,
    SentMessagesController,
    ReceivedHomesController,
    TourRepliesController,
    HomeOffersController,
    SavedRepliesController,
  ],
  providers: [
    LeadsService,
    LeadsRepository,
    ToursService,
    ToursRepository,
    HomeSetsService,
    HomeSetsRepository,
    LeadRepliesService,
    LeadRepliesRepository,
    SavedRepliesService,
    SavedRepliesRepository,
  ],
})
export class LeadsModule {}
