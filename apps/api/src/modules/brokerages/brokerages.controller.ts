import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { siteBrokerageResponseSchema } from '@homes/shared';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { PublicCache } from '../../common/interceptors/public-cache.interceptor';
import { BrokeragesService } from './brokerages.service';

@ApiTags('brokerages')
@Controller('brokerages')
export class BrokeragesController {
  constructor(private readonly brokerages: BrokeragesService) {}

  @Public()
  @PublicCache()
  @Get('site')
  @ApiOperation({ summary: 'Licensed brokerage behind this site' })
  @ApiZodResponse(siteBrokerageResponseSchema)
  site() {
    return this.brokerages.getSite();
  }
}
