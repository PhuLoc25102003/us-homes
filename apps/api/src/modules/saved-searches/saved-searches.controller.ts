import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createSavedSearchSchema,
  savedSearchCreatedResponseSchema,
  savedSearchListResponseSchema,
  type CreateSavedSearchInput,
} from '@homes/shared';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { SavedSearchesService } from './saved-searches.service';

/** Dữ liệu của chính người gọi: luôn lọc theo `user.id`. Id của người khác coi như không có. */
@ApiTags('saved-searches')
@ApiCookieAuth()
@Controller('saved-searches')
export class SavedSearchesController {
  constructor(private readonly savedSearches: SavedSearchesService) {}

  @Get()
  @ApiOperation({ summary: 'Searches the caller saved, with the number of new homes' })
  @ApiZodResponse(savedSearchListResponseSchema)
  list(@CurrentUser() user: CurrentUserData) {
    return this.savedSearches.list(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Save a search (idempotent for the same filters)' })
  @ApiZodBody(createSavedSearchSchema)
  @ApiZodResponse(savedSearchCreatedResponseSchema, 201)
  create(
    @Body(new ZodValidationPipe(createSavedSearchSchema)) { filters }: CreateSavedSearchInput,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.savedSearches.create(user.id, filters);
  }

  @Post(':id/viewed')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Mark the homes of a saved search as seen' })
  markViewed(@CurrentUser() user: CurrentUserData, @Param('id') id: string): Promise<void> {
    return this.savedSearches.markViewed(user.id, id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a saved search' })
  remove(@CurrentUser() user: CurrentUserData, @Param('id') id: string): Promise<void> {
    return this.savedSearches.remove(user.id, id);
  }
}
