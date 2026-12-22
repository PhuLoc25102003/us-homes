import { Body, Controller, Get, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  agentPageSchema,
  agentProfileResponseSchema,
  cursorPaginationSchema,
  updateAgentProfileSchema,
} from '@homes/shared';
import type { CursorPagination, UpdateAgentProfileInput } from '@homes/shared';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodQuery } from '../../common/decorators/api-zod-query.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { PublicCache } from '../../common/interceptors/public-cache.interceptor';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AgentsService } from './agents.service';

@ApiTags('agents')
@Controller('agents')
export class AgentsController {
  constructor(private readonly agents: AgentsService) {}

  @Public()
  @PublicCache()
  @Get()
  @ApiOperation({ summary: 'Published agent profiles of the site brokerage' })
  @ApiZodQuery(cursorPaginationSchema)
  @ApiZodResponse(agentPageSchema)
  list(@Query(new ZodValidationPipe(cursorPaginationSchema)) query: CursorPagination) {
    return this.agents.list(query);
  }

  /** Chỉ đọc và sửa hồ sơ của chính người gọi, nên không nhận `id`. */
  @Get('me')
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Public profile of the caller, published or not' })
  @ApiZodResponse(agentProfileResponseSchema)
  profile(@CurrentUser() user: CurrentUserData) {
    return this.agents.profile(user.id);
  }

  @Put('me')
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update the public profile of the caller' })
  @ApiZodBody(updateAgentProfileSchema)
  @ApiZodResponse(agentProfileResponseSchema)
  updateProfile(
    @Body(new ZodValidationPipe(updateAgentProfileSchema)) dto: UpdateAgentProfileInput,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.agents.updateProfile(dto, user);
  }
}
