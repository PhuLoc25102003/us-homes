import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { agentPageSchema, cursorPaginationSchema } from '@homes/shared';
import type { CursorPagination } from '@homes/shared';
import { ApiZodQuery } from '../../common/decorators/api-zod-query.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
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
}
