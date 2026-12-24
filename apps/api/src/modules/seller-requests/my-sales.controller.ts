import { Body, Controller, Get, Header, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  cursorPaginationSchema,
  homeReportResponseSchema,
  leadReplyResponseSchema,
  mySalePageSchema,
  replyLeadSchema,
  type CursorPagination,
  type ReplyLeadInput,
} from '@homes/shared';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodQuery } from '../../common/decorators/api-zod-query.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AccountThrottle, AuthThrottlerGuard } from '../auth/auth-throttler.guard';
import { SalesService } from './sales.service';

/** Nhà mà chính người gọi đang muốn bán. */
@ApiTags('users')
@ApiCookieAuth()
@Controller('users/me/sales')
export class MySalesController {
  constructor(private readonly sales: SalesService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Homes the caller asked to sell while logged in, newest first' })
  @ApiZodQuery(cursorPaginationSchema)
  @ApiZodResponse(mySalePageSchema)
  list(
    @Query(new ZodValidationPipe(cursorPaginationSchema)) query: CursorPagination,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.sales.listMine(user, query);
  }

  @Get(':id/report')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'How much interest the caller home is getting, once it is listed' })
  @ApiZodResponse(homeReportResponseSchema)
  report(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.sales.myReport(id, user);
  }

  /** Giới hạn theo người vì có thể gửi mail cho agent. */
  @Post(':id/replies')
  @UseGuards(AuthThrottlerGuard)
  @AccountThrottle()
  @ApiOperation({ summary: 'Write to the agent about a home the caller wants to sell' })
  @ApiZodBody(replyLeadSchema)
  @ApiZodResponse(leadReplyResponseSchema, 201)
  reply(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(replyLeadSchema)) dto: ReplyLeadInput,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.sales.replyAsOwner(id, dto, user);
  }
}
