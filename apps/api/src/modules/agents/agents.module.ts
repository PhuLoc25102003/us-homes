import { Module } from '@nestjs/common';
import { BrokeragesModule } from '../brokerages/brokerages.module';
import { AgentsController } from './agents.controller';
import { AgentsRepository } from './agents.repository';
import { AgentsService } from './agents.service';
import { StaffInvitesController } from './staff-invites.controller';
import { StaffInvitesRepository } from './staff-invites.repository';
import { StaffInvitesService } from './staff-invites.service';

@Module({
  imports: [BrokeragesModule],
  controllers: [StaffInvitesController, AgentsController],
  providers: [AgentsService, AgentsRepository, StaffInvitesService, StaffInvitesRepository],
})
export class AgentsModule {}
