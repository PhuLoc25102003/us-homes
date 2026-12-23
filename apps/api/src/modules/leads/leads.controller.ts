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
  createLeadSchema,
  followUpResponseSchema,
  inboxQuerySchema,
  inboxCountsResponseSchema,
  inboxSearchSchema,
  leadCreatedResponseSchema,
  leadExportQuerySchema,
  leadListResponseSchema,
  overviewResponseSchema,
  setTourSchema,
  tourQuerySchema,
  tourSetResponseSchema,
  updateFollowUpSchema,
} from '@homes/shared';
import type {
  AddClientInput,
  AssignAgentInput,
  CreateLeadInput,
  InboxQuery,
  InboxSearch,
  LeadExportQuery,
  SetTourInput,
  TourQuery,
  UpdateFollowUpInput,
} from '@homes/shared';
import type { FastifyRequest } from 'fastify';
import { ApiZodQuery } from '../../common/decorators/api-zod-query.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AuthThrottlerGuard, RegisterThrottle } from '../auth/auth-throttler.guard';
import { LeadsService } from './leads.service';
import { ToursService } from './tours.service';

@ApiTags('leads')
@Controller('leads')
export class LeadsController {
  constructor(
    private readonly leads: LeadsService,
    private readonly tours: ToursService,
  ) {}

  /** Khách chưa đăng nhập gửi được. Giới hạn theo IP như đăng ký, vì có thể dùng để spam agent. */
  @Public()
  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(AuthThrottlerGuard)
  @RegisterThrottle()
  @ApiOperation({ summary: 'Contact the listing agent' })
  @ApiZodBody(createLeadSchema)
  @ApiZodResponse(leadCreatedResponseSchema, 202)
  create(
    @Body(new ZodValidationPipe(createLeadSchema)) dto: CreateLeadInput,
    @Req() request: FastifyRequest,
  ) {
    return this.leads.create(dto, request.ip);
  }

  @Get()
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Leads assigned to the agent, or the whole brokerage for its admin' })
  @ApiZodQuery(inboxQuerySchema)
  @ApiZodResponse(leadListResponseSchema)
  list(
    @Query(new ZodValidationPipe(inboxQuerySchema)) query: InboxQuery,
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
  @ApiOperation({ summary: 'Find leads by name, email, phone or address, same scope as the list' })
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
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="clients.csv"')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'CSV file with the newest leads of the brokerage' })
  @ApiZodQuery(leadExportQuerySchema)
  @ApiProduces('text/csv')
  @ApiOkResponse({ schema: { type: 'string' } })
  exportCsv(
    @Query(new ZodValidationPipe(leadExportQuerySchema)) { locale }: LeadExportQuery,
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
  ) {
    return this.leads.exportCsv(locale, user, request.ip);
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
  @ApiOperation({ summary: 'Give a lead to someone else in the brokerage' })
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

  @Patch(':id')
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Change the status, the internal note or the call-back day of a lead' })
  @ApiZodBody(updateFollowUpSchema)
  @ApiZodResponse(followUpResponseSchema)
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateFollowUpSchema)) dto: UpdateFollowUpInput,
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
  ) {
    return this.leads.update(id, dto, user, request.ip);
  }
}
