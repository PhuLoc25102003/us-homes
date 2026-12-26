import { Controller, Get, Header, HttpCode, HttpStatus, Param, Put, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  clientThreadPageSchema,
  clientTurnPageSchema,
  cursorPaginationSchema,
  type CursorPagination,
} from '@homes/shared';
import { ApiZodQuery } from '../../common/decorators/api-zod-query.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ThreadsService } from './threads.service';

/** Các cuộc trò chuyện của chính người gọi, mỗi agent một cuộc. */
@ApiTags('users')
@ApiCookieAuth()
@Controller('users/me/threads')
export class ClientThreadsController {
  constructor(private readonly threads: ThreadsService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Conversations of the caller with agents, latest activity first' })
  @ApiZodQuery(cursorPaginationSchema)
  @ApiZodResponse(clientThreadPageSchema)
  list(
    @Query(new ZodValidationPipe(cursorPaginationSchema)) query: CursorPagination,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.threads.listForClient({ userId: user.id }, query);
  }

  @Get(':id/turns')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Messages and homes in a conversation of the caller, newest first' })
  @ApiZodQuery(cursorPaginationSchema)
  @ApiZodResponse(clientTurnPageSchema)
  turns(
    @Param('id') id: string,
    @Query(new ZodValidationPipe(cursorPaginationSchema)) query: CursorPagination,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.threads.turnsForClient(id, { userId: user.id }, query);
  }

  @Put(':id/seen')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'The caller is reading this conversation, so no email is needed' })
  markSeen(@Param('id') id: string, @CurrentUser() user: CurrentUserData): Promise<void> {
    return this.threads.markSeen(id, { userId: user.id });
  }
}
