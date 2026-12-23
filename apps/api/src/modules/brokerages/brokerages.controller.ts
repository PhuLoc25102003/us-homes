import { Body, Controller, Get, Ip, Put, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  assigneesResponseSchema,
  brokerageOptionsResponseSchema,
  ownBrokerageResponseSchema,
  brokerageSizePageSchema,
  brokerageSizeQuerySchema,
  siteBrokerageResponseSchema,
  updateBrokerageSchema,
} from '@homes/shared';
import type { BrokerageSizeQuery, UpdateBrokerageInput } from '@homes/shared';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodQuery } from '../../common/decorators/api-zod-query.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PublicCache } from '../../common/interceptors/public-cache.interceptor';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { BrokeragesService } from './brokerages.service';

@ApiTags('brokerages')
@Controller('brokerages')
export class BrokeragesController {
  constructor(private readonly brokerages: BrokeragesService) {}

  @Get()
  @Roles('ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Names of every brokerage' })
  @ApiZodResponse(brokerageOptionsResponseSchema)
  list() {
    return this.brokerages.listNames();
  }

  @Get('sizes')
  @Roles('ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Brokerages with how many people and homes for sale they have' })
  @ApiZodQuery(brokerageSizeQuerySchema)
  @ApiZodResponse(brokerageSizePageSchema)
  sizes(@Query(new ZodValidationPipe(brokerageSizeQuerySchema)) query: BrokerageSizeQuery) {
    return this.brokerages.sizes(query);
  }

  @Get('assignees')
  @Roles('BROKER_ADMIN', 'ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'People who can be put in charge of a home or a client' })
  @ApiZodResponse(assigneesResponseSchema)
  assignees(@CurrentUser() user: CurrentUserData) {
    return this.brokerages.assignees(user);
  }

  /** Chỉ công ty của chính người gọi, nên không nhận `id`. */
  @Get('mine')
  @Roles('BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Name and license of the caller brokerage' })
  @ApiZodResponse(ownBrokerageResponseSchema)
  mine(@CurrentUser() user: CurrentUserData) {
    return this.brokerages.mine(user);
  }

  @Put('mine')
  @Roles('BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Change the name and license of the caller brokerage' })
  @ApiZodBody(updateBrokerageSchema)
  @ApiZodResponse(ownBrokerageResponseSchema)
  updateMine(
    @Body(new ZodValidationPipe(updateBrokerageSchema)) dto: UpdateBrokerageInput,
    @CurrentUser() user: CurrentUserData,
    @Ip() ip: string,
  ) {
    return this.brokerages.updateMine(dto, user, ip);
  }

  @Public()
  @PublicCache()
  @Get('site')
  @ApiOperation({ summary: 'Licensed brokerage behind this site' })
  @ApiZodResponse(siteBrokerageResponseSchema)
  site() {
    return this.brokerages.getSite();
  }
}
