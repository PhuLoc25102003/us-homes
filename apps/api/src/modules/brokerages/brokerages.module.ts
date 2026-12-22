import { Module } from '@nestjs/common';
import { BrokeragesController } from './brokerages.controller';
import { BrokeragesRepository } from './brokerages.repository';
import { BrokeragesService } from './brokerages.service';

@Module({
  controllers: [BrokeragesController],
  providers: [BrokeragesService, BrokeragesRepository],
  exports: [BrokeragesService],
})
export class BrokeragesModule {}
