import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  answerTourSchema,
  cursorPaginationSchema,
  leadReplyResponseSchema,
  receivedHomesPageSchema,
  receivedOpinionSchema,
  replyLeadSchema,
  tourInviteResponseSchema,
  type AnswerTourInput,
  type CursorPagination,
  type ReceivedOpinionInput,
  type ReplyLeadInput,
} from '@homes/shared';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodQuery } from '../../common/decorators/api-zod-query.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AuthThrottlerGuard, ChatThrottle } from '../auth/auth-throttler.guard';
import { HomeSetsService } from './home-sets.service';
import { LeadRepliesService } from './lead-replies.service';
import { ToursService } from './tours.service';

/** Việc người mua làm trên tin của chính họ. Giới hạn theo người vì có thể gửi mail cho agent. */
@ApiTags('users')
@ApiCookieAuth()
@Controller('users/me/messages')
@UseGuards(AuthThrottlerGuard)
@ChatThrottle()
export class SentMessagesController {
  constructor(
    private readonly replies: LeadRepliesService,
    private readonly tours: ToursService,
  ) {}

  @Post(':id/replies')
  @ApiOperation({ summary: 'Write back to the agent in a message sent by the caller' })
  @ApiZodBody(replyLeadSchema)
  @ApiZodResponse(leadReplyResponseSchema, 201)
  reply(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(replyLeadSchema)) dto: ReplyLeadInput,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.replies.sendFromClient(id, dto, { userId: user.id });
  }

  @Put(':id/visit')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept the time of a visit, or ask for another one, when logged in' })
  @ApiZodBody(answerTourSchema)
  @ApiZodResponse(tourInviteResponseSchema)
  answerVisit(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(answerTourSchema)) dto: AnswerTourInput,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.tours.replyAsClient(id, dto, { userId: user.id });
  }
}

/** Nhà agent gửi trong tin của chính người gọi. Tách riêng vì bấm từng căn thì gọi nhiều lần liền nhau. */
@ApiTags('users')
@ApiCookieAuth()
@Controller('users/me/messages/:id/homes')
export class ReceivedHomesController {
  constructor(private readonly sets: HomeSetsService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  // Web dùng `/users/me/threads`. Xoá ở lần deploy sau.
  @ApiOperation({ deprecated: true, summary: 'Homes an agent picked for the caller, newest first' })
  @ApiZodQuery(cursorPaginationSchema)
  @ApiZodResponse(receivedHomesPageSchema)
  list(
    @Param('id') id: string,
    @Query(new ZodValidationPipe(cursorPaginationSchema)) query: CursorPagination,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.sets.received(id, query, user.id);
  }

  @Put(':setId/opinion')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Say whether a picked home is liked, when logged in' })
  @ApiZodBody(receivedOpinionSchema)
  opinion(
    @Param('id') leadId: string,
    @Param('setId') id: string,
    @Body(new ZodValidationPipe(receivedOpinionSchema)) dto: ReceivedOpinionInput,
    @CurrentUser() user: CurrentUserData,
  ): Promise<void> {
    return this.sets.setOpinionAsClient({ id, leadId, client: { userId: user.id } }, dto);
  }
}
