import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createSavedSearchSchema,
  savedSearchCreatedResponseSchema,
  savedSearchListResponseSchema,
  searchEmailSchema,
  unsubscribeSchema,
  type CreateSavedSearchInput,
  type SearchEmailInput,
  type UnsubscribeInput,
} from '@homes/shared';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodQuery } from '../../common/decorators/api-zod-query.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AnyOrigin, Public } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { SavedSearchesService } from './saved-searches.service';
import { SearchEmailsService } from './search-emails.service';

/** Dữ liệu của chính người gọi: luôn lọc theo `user.id`. Id của người khác coi như không có. */
@ApiTags('saved-searches')
@ApiCookieAuth()
@Controller('saved-searches')
export class SavedSearchesController {
  constructor(
    private readonly savedSearches: SavedSearchesService,
    private readonly emails: SearchEmailsService,
  ) {}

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

  /** Công khai vì hộp thư tự gọi, không có phiên. Mã trên URL theo RFC 8058, chỉ dùng để huỷ nhận. */
  @Public()
  @AnyOrigin()
  @Post('unsubscribe')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Stop every email about new homes with the link in the email' })
  @ApiZodQuery(unsubscribeSchema)
  unsubscribe(
    @Query(new ZodValidationPipe(unsubscribeSchema)) { token }: UnsubscribeInput,
  ): Promise<void> {
    return this.emails.unsubscribe(token);
  }

  @Put(':id/email')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Turn the email about new homes on or off for a saved search' })
  @ApiZodBody(searchEmailSchema)
  setEmail(
    @CurrentUser() user: CurrentUserData,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(searchEmailSchema)) dto: SearchEmailInput,
  ): Promise<void> {
    return this.savedSearches.setEmail(user.id, id, dto);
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
