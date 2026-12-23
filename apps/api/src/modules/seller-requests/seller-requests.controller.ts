import {
  Body,
  Controller,
  Get,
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
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  assignSellerRequestSchema,
  createSellerRequestSchema,
  followUpResponseSchema,
  inboxQuerySchema,
  inboxSearchSchema,
  sellerRequestCreatedResponseSchema,
  sellerRequestListResponseSchema,
  updateFollowUpSchema,
} from '@homes/shared';
import type {
  AssignSellerRequestInput,
  CreateSellerRequestInput,
  InboxQuery,
  InboxSearch,
  UpdateFollowUpInput,
} from '@homes/shared';
import type { FastifyRequest } from 'fastify';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodQuery } from '../../common/decorators/api-zod-query.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AuthThrottlerGuard, RegisterThrottle } from '../auth/auth-throttler.guard';
import { SellerRequestsService } from './seller-requests.service';

@ApiTags('seller-requests')
@Controller('seller-requests')
export class SellerRequestsController {
  constructor(private readonly requests: SellerRequestsService) {}

  /** Khách chưa đăng nhập gửi được. Giới hạn theo IP như gửi lead, để tránh spam. */
  @Public()
  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(AuthThrottlerGuard)
  @RegisterThrottle()
  @ApiOperation({ summary: 'Ask what a home could sell for' })
  @ApiZodBody(createSellerRequestSchema)
  @ApiZodResponse(sellerRequestCreatedResponseSchema, 202)
  create(
    @Body(new ZodValidationPipe(createSellerRequestSchema)) dto: CreateSellerRequestInput,
    @Req() request: FastifyRequest,
  ) {
    return this.requests.create(dto, request.ip);
  }

  @Get()
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Seller requests of the caller brokerage' })
  @ApiZodQuery(inboxQuerySchema)
  @ApiZodResponse(sellerRequestListResponseSchema)
  list(
    @Query(new ZodValidationPipe(inboxQuerySchema)) query: InboxQuery,
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
  ) {
    return this.requests.list(query, user, request.ip);
  }

  @Post('search')
  @HttpCode(HttpStatus.OK)
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Find seller requests by phone or address, same scope as the list' })
  @ApiZodBody(inboxSearchSchema)
  @ApiZodResponse(sellerRequestListResponseSchema)
  search(
    @Body(new ZodValidationPipe(inboxSearchSchema)) query: InboxSearch,
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
  ) {
    return this.requests.list(query, user, request.ip);
  }

  /** Đã có người khác nhận thì trả 404, như với yêu cầu của công ty khác. */
  @Put(':id/agent')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Take a seller request, give it back, or give it to someone' })
  @ApiZodBody(assignSellerRequestSchema)
  assign(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(assignSellerRequestSchema)) { agentId }: AssignSellerRequestInput,
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
  ) {
    return this.requests.assign(id, agentId, user, request.ip);
  }

  @Patch(':id')
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({
    summary: 'Change the status, the internal note or the call-back day of a seller request',
  })
  @ApiZodBody(updateFollowUpSchema)
  @ApiZodResponse(followUpResponseSchema)
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateFollowUpSchema)) dto: UpdateFollowUpInput,
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
  ) {
    return this.requests.update(id, dto, user, request.ip);
  }
}
