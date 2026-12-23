import { Module } from '@nestjs/common';
import { SearchGroupsController } from './search-groups.controller';
import { SearchGroupsRepository } from './search-groups.repository';
import { SearchGroupsService } from './search-groups.service';

@Module({
  controllers: [SearchGroupsController],
  providers: [SearchGroupsService, SearchGroupsRepository],
})
export class SearchGroupsModule {}
