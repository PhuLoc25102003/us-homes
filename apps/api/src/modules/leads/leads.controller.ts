import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createLeadSchema,
  cursorPaginationSchema,
  leadCreatedResponseSchema,
  leadListResponseSchema,
} from '@homes/shared';
import type { CreateLeadInput, CursorPagination } from '@homes/shared';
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

@ApiTags('leads')
@Controller('leads')
export class LeadsController {
  constructor(private readonly leads: LeadsService) {}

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
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Leads assigned to the agent, or the whole brokerage for its admin' })
  @ApiZodQuery(cursorPaginationSchema)
  @ApiZodResponse(leadListResponseSchema)
  list(
    @Query(new ZodValidationPipe(cursorPaginationSchema)) query: CursorPagination,
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
  ) {
    return this.leads.list(query, user, request.ip);
  }
}
