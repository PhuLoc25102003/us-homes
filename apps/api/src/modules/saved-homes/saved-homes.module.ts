import { Module } from '@nestjs/common';
import { SavedHomesController } from './saved-homes.controller';
import { SavedHomesRepository } from './saved-homes.repository';
import { SavedHomesService } from './saved-homes.service';

@Module({
  controllers: [SavedHomesController],
  providers: [SavedHomesService, SavedHomesRepository],
})
export class SavedHomesModule {}
