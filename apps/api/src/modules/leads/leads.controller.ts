import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  addClientSchema,
  assignAgentSchema,
  clientResponseSchema,
  createHomeSetSchema,
  createLeadSchema,
  cursorPaginationSchema,
  leadFollowUpResponseSchema,
  homeSetCreatedResponseSchema,
  homeSetPageSchema,
  inboxCountsResponseSchema,
  inboxSearchSchema,
  leadConversationResponseSchema,
  leadCreatedResponseSchema,
  leadExportQuerySchema,
  leadListResponseSchema,
  leadQuerySchema,
  leadReplyResponseSchema,
  overviewResponseSchema,
  replyLeadSchema,
  setTourSchema,
  tourQuerySchema,
  tourSetResponseSchema,
  updateLeadSchema,
} from '@homes/shared';
import type {
  AddClientInput,
  AssignAgentInput,
  CreateHomeSetInput,
  CreateLeadInput,
  CursorPagination,
  InboxSearch,
  LeadExportQuery,
  LeadQuery,
  ReplyLeadInput,
  SetTourInput,
  TourQuery,
  UpdateLeadInput,
} from '@homes/shared';
import type { FastifyRequest } from 'fastify';
import { EXCEL_TYPE } from '../../common/base/table-file';
import { ApiZodQuery } from '../../common/decorators/api-zod-query.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { CurrentUser, OptionalUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { OptionalAuth } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AuthThrottlerGuard, RegisterThrottle } from '../auth/auth-throttler.guard';
import { HomeSetsService } from './home-sets.service';
import { LeadRepliesService } from './lead-replies.service';
import { LeadsService } from './leads.service';
import { ToursService } from './tours.service';

@ApiTags('leads')
@Controller('leads')
export class LeadsController {
  constructor(
    private readonly leads: LeadsService,
    private readonly tours: ToursService,
    private readonly homeSets: HomeSetsService,
    private readonly replies: LeadRepliesService,
  ) {}

  /** Khách chưa đăng nhập gửi được. Giới hạn theo IP như đăng ký, vì có thể dùng để spam agent. */
  @OptionalAuth()
  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(AuthThrottlerGuard)
  @RegisterThrottle()
  @ApiOperation({ summary: 'Contact the listing agent' })
  @ApiZodBody(createLeadSchema)
  @ApiZodResponse(leadCreatedResponseSchema, 202)
  create(
    @Body(new ZodValidationPipe(createLeadSchema)) dto: CreateLeadInput,
    @OptionalUser() user: CurrentUserData | null,
    @Req() request: FastifyRequest,
  ) {
    return this.leads.create(dto, request.ip, user?.id ?? null);
  }

  @Get()
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  // Web dùng `/leads/threads`. Xoá ở lần deploy sau.
  @ApiOperation({
    deprecated: true,
    summary: 'Leads assigned to the agent, or the whole brokerage for its admin',
  })
  @ApiZodQuery(leadQuerySchema)
  @ApiZodResponse(leadListResponseSchema)
  list(
    @Query(new ZodValidationPipe(leadQuerySchema)) query: LeadQuery,
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
  ) {
    return this.leads.list(query, user, request.ip);
  }

  @Post('clients')
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Add a client who called or came in, about a home of the brokerage' })
  @ApiZodBody(addClientSchema)
  @ApiZodResponse(leadCreatedResponseSchema, 201)
  addClient(
    @Body(new ZodValidationPipe(addClientSchema)) dto: AddClientInput,
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
  ) {
    return this.leads.addClient(dto, user, request.ip);
  }

  @Post('search')
  @HttpCode(HttpStatus.OK)
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  // Web dùng `/leads/threads`. Xoá ở lần deploy sau.
  @ApiOperation({
    deprecated: true,
    summary: 'Find leads by name, email, phone or address, same scope as the list',
  })
  @ApiZodBody(inboxSearchSchema)
  @ApiZodResponse(leadListResponseSchema)
  search(
    @Body(new ZodValidationPipe(inboxSearchSchema)) query: InboxSearch,
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
  ) {
    return this.leads.list(query, user, request.ip);
  }

  @Get('tours')
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Open leads with a visit from today on, soonest first' })
  @ApiZodQuery(tourQuerySchema)
  @ApiZodResponse(leadListResponseSchema)
  listTours(
    @Query(new ZodValidationPipe(tourQuerySchema)) query: TourQuery,
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
  ) {
    return this.leads.tours(query, user, request.ip);
  }

  @Get('export')
  @Roles('BROKER_ADMIN')
  @ApiCookieAuth()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'CSV or Excel file with the newest leads of the brokerage' })
  @ApiZodQuery(leadExportQuerySchema)
  @ApiProduces('text/csv', EXCEL_TYPE)
  @ApiOkResponse({ schema: { type: 'string' } })
  exportFile(
    @Query(new ZodValidationPipe(leadExportQuerySchema)) query: LeadExportQuery,
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
  ) {
    return this.leads.exportFile(query, user, request.ip);
  }

  @Get('counts')
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'New leads and seller requests the caller can open' })
  @ApiZodResponse(inboxCountsResponseSchema)
  counts(@CurrentUser() user: CurrentUserData) {
    return this.leads.counts(user);
  }

  @Get('overview')
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Numbers for the overview page: own clients, or the whole brokerage' })
  @ApiZodResponse(overviewResponseSchema)
  overview(@CurrentUser() user: CurrentUserData) {
    return this.leads.overview(user);
  }

  /** Chỉ trong công ty của người gọi: lead của công ty khác trả 404. */
  @Put(':id/agent')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({
    summary:
      'Give a client, with every message in the conversation, to someone else in the brokerage',
  })
  @ApiZodBody(assignAgentSchema)
  assign(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(assignAgentSchema)) { agentId }: AssignAgentInput,
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
  ) {
    return this.leads.assign(id, agentId, user, request.ip);
  }

  @Put(':id/tour')
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Set the time of a visit and send the client a link to reply' })
  @ApiZodBody(setTourSchema)
  @ApiZodResponse(tourSetResponseSchema)
  setTour(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(setTourSchema)) dto: SetTourInput,
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
  ) {
    return this.tours.set(id, dto, user, request.ip);
  }

  @Get(':id')
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  // Web dùng `/leads/threads`. Xoá ở lần deploy sau.
  @ApiOperation({
    deprecated: true,
    summary: 'Name and contact details of the client who sent a lead',
  })
  @ApiZodResponse(clientResponseSchema)
  client(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
  ) {
    return this.leads.client(id, user, request.ip);
  }

  @Get(':id/conversation')
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  // Web dùng `/leads/threads`. Xoá ở lần deploy sau.
  @ApiOperation({
    deprecated: true,
    summary: 'Replies, visit and status of a lead that is already open on screen',
  })
  @ApiZodResponse(leadConversationResponseSchema)
  conversation(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.leads.conversation(id, user);
  }

  @Get(':id/home-sets')
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Homes sent to the client of a lead and what they liked, newest first' })
  @ApiZodQuery(cursorPaginationSchema)
  @ApiZodResponse(homeSetPageSchema)
  listHomeSets(
    @Param('id') id: string,
    @Query(new ZodValidationPipe(cursorPaginationSchema)) query: CursorPagination,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.homeSets.list(id, query, user);
  }

  @Post(':id/home-sets')
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Send the client a link to homes picked for them' })
  @ApiZodBody(createHomeSetSchema)
  @ApiZodResponse(homeSetCreatedResponseSchema, 201)
  sendHomes(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(createHomeSetSchema)) dto: CreateHomeSetInput,
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
  ) {
    return this.homeSets.create(id, dto, user, request.ip);
  }

  @Post(':id/replies')
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({
    summary: 'Write to the client. Unread messages reach them in one email about a minute later',
  })
  @ApiZodBody(replyLeadSchema)
  @ApiZodResponse(leadReplyResponseSchema, 201)
  reply(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(replyLeadSchema)) dto: ReplyLeadInput,
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
  ) {
    return this.replies.send(id, dto, user, request.ip);
  }

  @Put(':id/replies/:replyId/mail')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Try again to email a message that did not reach the client' })
  retryMail(
    @Param('id') id: string,
    @Param('replyId') replyId: string,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.replies.retryMail(id, replyId, user);
  }

  @Patch(':id')
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({
    summary: 'Change the status, the result, the internal note or the call-back day of a lead',
  })
  @ApiZodBody(updateLeadSchema)
  @ApiZodResponse(leadFollowUpResponseSchema)
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateLeadSchema)) dto: UpdateLeadInput,
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
  ) {
    return this.leads.update(id, dto, user, request.ip);
  }
}
