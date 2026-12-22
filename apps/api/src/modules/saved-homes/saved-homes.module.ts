import { Module } from '@nestjs/common';
import { PriceEmailsService } from './price-emails.service';
import { SavedHomesController } from './saved-homes.controller';
import { SavedHomesRepository } from './saved-homes.repository';
import { SavedHomesService } from './saved-homes.service';

@Module({
  controllers: [SavedHomesController],
  providers: [SavedHomesService, PriceEmailsService, SavedHomesRepository],
})
export class SavedHomesModule {}
