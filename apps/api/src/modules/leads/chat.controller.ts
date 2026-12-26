import { Body, Controller, Header, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  chatOpinionSchema,
  chatReplySchema,
  chatTokenSchema,
  chatTurnsSchema,
  chatVisitSchema,
  clientThreadResponseSchema,
  clientTurnPageSchema,
  leadReplyResponseSchema,
  tourInviteResponseSchema,
  type ChatOpinionInput,
  type ChatReplyInput,
  type ChatTokenInput,
  type ChatTurnsInput,
  type ChatVisitInput,
} from '@homes/shared';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AuthThrottlerGuard, ChatThrottle } from '../auth/auth-throttler.guard';
import { ChatLinksService } from './chat-links.service';
import { HomeSetsService } from './home-sets.service';
import { LeadRepliesService } from './lead-replies.service';
import { ThreadsService } from './threads.service';
import { ToursService } from './tours.service';

/**
 * Khách vãng lai nói tiếp bằng link trong mail. Mã trong link là quyền xem và viết; POST để mã không nằm
 * trên URL và trong log. Giới hạn theo IP vì chưa biết là ai.
 */
@ApiTags('leads')
@Public()
@Controller('chat')
@UseGuards(AuthThrottlerGuard)
@ChatThrottle()
export class ChatController {
  constructor(
    private readonly links: ChatLinksService,
    private readonly threads: ThreadsService,
    private readonly replies: LeadRepliesService,
    private readonly tours: ToursService,
    private readonly homeSets: HomeSetsService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Conversation behind the link in an email, without an account' })
  @ApiZodBody(chatTokenSchema)
  @ApiZodResponse(clientThreadResponseSchema)
  async open(@Body(new ZodValidationPipe(chatTokenSchema)) { token }: ChatTokenInput) {
    const client = await this.links.read(token);
    return this.threads.oneForClient(client.threadId, client);
  }

  @Post('turns')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Messages and homes in that conversation, newest first' })
  @ApiZodBody(chatTurnsSchema)
  @ApiZodResponse(clientTurnPageSchema)
  async turns(@Body(new ZodValidationPipe(chatTurnsSchema)) { token, ...query }: ChatTurnsInput) {
    const client = await this.links.read(token);
    return this.threads.turnsForClient(client.threadId, client, query);
  }

  @Post('seen')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'The client is reading, so no email is needed' })
  @ApiZodBody(chatTokenSchema)
  async markSeen(@Body(new ZodValidationPipe(chatTokenSchema)) { token }: ChatTokenInput) {
    const client = await this.links.read(token);
    await this.threads.markSeen(client.threadId, client);
  }

  @Post('replies')
  @ApiOperation({ summary: 'Write back to the agent' })
  @ApiZodBody(chatReplySchema)
  @ApiZodResponse(leadReplyResponseSchema, 201)
  async reply(
    @Body(new ZodValidationPipe(chatReplySchema)) { token, leadId, ...input }: ChatReplyInput,
  ) {
    return this.replies.sendFromClient(leadId, input, await this.links.read(token));
  }

  @Post('visit')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept the time of a visit, or ask for another one' })
  @ApiZodBody(chatVisitSchema)
  @ApiZodResponse(tourInviteResponseSchema)
  async answerVisit(
    @Body(new ZodValidationPipe(chatVisitSchema)) { token, leadId, ...input }: ChatVisitInput,
  ) {
    return this.tours.replyAsClient(leadId, input, await this.links.read(token));
  }

  @Post('opinion')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Say whether a picked home is liked' })
  @ApiZodBody(chatOpinionSchema)
  async opinion(
    @Body(new ZodValidationPipe(chatOpinionSchema))
    { token, leadId, setId, ...input }: ChatOpinionInput,
  ): Promise<void> {
    const client = await this.links.read(token);
    return this.homeSets.setOpinionAsClient({ id: setId, leadId, client }, input);
  }
}
