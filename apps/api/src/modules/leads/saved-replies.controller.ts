import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createSavedReplySchema,
  savedRepliesResponseSchema,
  savedReplyResponseSchema,
  type CreateSavedReplyInput,
} from '@homes/shared';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { SavedRepliesService } from './saved-replies.service';

@ApiTags('saved-replies')
@ApiCookieAuth()
@Roles('AGENT', 'BROKER_ADMIN')
@Controller('saved-replies')
export class SavedRepliesController {
  constructor(private readonly replies: SavedRepliesService) {}

  @Get()
  @ApiOperation({ summary: 'Own saved texts for answering clients, newest first' })
  @ApiZodResponse(savedRepliesResponseSchema)
  list(@CurrentUser() user: CurrentUserData) {
    return this.replies.list(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Save a text to use again' })
  @ApiZodBody(createSavedReplySchema)
  @ApiZodResponse(savedReplyResponseSchema, 201)
  create(
    @Body(new ZodValidationPipe(createSavedReplySchema)) dto: CreateSavedReplyInput,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.replies.create(dto, user.id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete an own saved text' })
  remove(@Param('id') id: string, @CurrentUser() user: CurrentUserData): Promise<void> {
    return this.replies.remove(id, user.id);
  }
}
