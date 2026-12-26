import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  cursorPaginationSchema,
  inboxQuerySchema,
  inboxSearchSchema,
  threadChangesResponseSchema,
  threadPageSchema,
  threadResponseSchema,
  turnPageSchema,
  type CursorPagination,
  type InboxQuery,
  type InboxSearch,
} from '@homes/shared';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodQuery } from '../../common/decorators/api-zod-query.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ThreadsService } from './threads.service';

/** Hộp thư: mỗi khách một cuộc trò chuyện. Cùng phạm vi với `/leads`. */
@ApiTags('leads')
@ApiCookieAuth()
@Roles('AGENT', 'BROKER_ADMIN')
@Controller('leads/threads')
export class ThreadsController {
  constructor(private readonly threads: ThreadsService) {}

  @Get()
  @ApiOperation({ summary: 'One conversation per client, latest activity first' })
  @ApiZodQuery(inboxQuerySchema)
  @ApiZodResponse(threadPageSchema)
  list(
    @Query(new ZodValidationPipe(inboxQuerySchema)) query: InboxQuery,
    @CurrentUser() user: CurrentUserData,
    @Ip() ip: string,
  ) {
    return this.threads.list(query, user, ip);
  }

  @Post('search')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Find conversations by name, email, phone or address' })
  @ApiZodBody(inboxSearchSchema)
  @ApiZodResponse(threadPageSchema)
  search(
    @Body(new ZodValidationPipe(inboxSearchSchema)) query: InboxSearch,
    @CurrentUser() user: CurrentUserData,
    @Ip() ip: string,
  ) {
    return this.threads.list(query, user, ip);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One conversation, by its id or the id of a lead in it' })
  @ApiZodResponse(threadResponseSchema)
  one(@Param('id') id: string, @CurrentUser() user: CurrentUserData, @Ip() ip: string) {
    return this.threads.one(id, user, ip);
  }

  @Get(':id/changes')
  @ApiOperation({ summary: 'What changed in an open conversation. No contact details' })
  @ApiZodResponse(threadChangesResponseSchema)
  changes(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.threads.changes(id, user);
  }

  @Put(':id/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'The caller has opened this conversation' })
  read(@Param('id') id: string, @CurrentUser() user: CurrentUserData): Promise<void> {
    return this.threads.markRead(id, user);
  }

  @Get(':id/turns')
  @ApiOperation({ summary: 'Questions, messages and sent homes of a conversation, newest first' })
  @ApiZodQuery(cursorPaginationSchema)
  @ApiZodResponse(turnPageSchema)
  turns(
    @Param('id') id: string,
    @Query(new ZodValidationPipe(cursorPaginationSchema)) query: CursorPagination,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.threads.turns(id, query, user);
  }
}
