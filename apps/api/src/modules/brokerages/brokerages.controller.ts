import { Controller, Get } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { brokerageOptionsResponseSchema, siteBrokerageResponseSchema } from '@homes/shared';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PublicCache } from '../../common/interceptors/public-cache.interceptor';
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

  @Public()
  @PublicCache()
  @Get('site')
  @ApiOperation({ summary: 'Licensed brokerage behind this site' })
  @ApiZodResponse(siteBrokerageResponseSchema)
  site() {
    return this.brokerages.getSite();
  }
}
