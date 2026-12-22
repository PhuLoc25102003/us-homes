import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createSellerRequestSchema,
  sellerRequestCreatedResponseSchema,
  sellerRequestListResponseSchema,
} from '@homes/shared';
import type { CreateSellerRequestInput } from '@homes/shared';
import type { FastifyRequest } from 'fastify';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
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
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Seller requests of the caller brokerage' })
  @ApiZodResponse(sellerRequestListResponseSchema)
  list(@CurrentUser() user: CurrentUserData, @Req() request: FastifyRequest) {
    return this.requests.list(user, request.ip);
  }
}
