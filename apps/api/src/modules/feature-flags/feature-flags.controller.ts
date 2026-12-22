import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { webFeatureFlagsSchema, type WebFeatureFlags } from '@homes/shared';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { PublicCache } from '../../common/interceptors/public-cache.interceptor';
import { FeatureFlagsService } from './feature-flags.service';

@ApiTags('feature-flags')
@Controller('feature-flags')
export class FeatureFlagsController {
  constructor(private readonly flags: FeatureFlagsService) {}

  @Public()
  @PublicCache()
  @Get()
  @ApiOperation({ summary: 'Tính năng đang bật, chỉ gồm cờ dành cho web' })
  @ApiZodResponse(webFeatureFlagsSchema)
  list(): WebFeatureFlags {
    return this.flags.forWeb();
  }
}
