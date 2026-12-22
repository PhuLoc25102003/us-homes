import { Module } from '@nestjs/common';
import { SavedSearchesController } from './saved-searches.controller';
import { SavedSearchesRepository } from './saved-searches.repository';
import { SavedSearchesService } from './saved-searches.service';
import { SearchEmailsService } from './search-emails.service';

@Module({
  controllers: [SavedSearchesController],
  providers: [SavedSearchesService, SearchEmailsService, SavedSearchesRepository],
})
export class SavedSearchesModule {}
