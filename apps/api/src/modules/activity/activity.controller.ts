import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  activityPageSchema,
  activityQuerySchema,
  cursorPaginationSchema,
  listingHistorySchema,
} from '@homes/shared';
import type { ActivityQuery, CursorPagination } from '@homes/shared';
import { ApiZodQuery } from '../../common/decorators/api-zod-query.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CheckOwnership } from '../../common/decorators/check-ownership.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ActivityService } from './activity.service';

/** Đọc `AuditLog`. Không có tên khách, IP hay nội dung tin. */
@ApiTags('activity')
@ApiCookieAuth()
@Controller()
export class ActivityController {
  constructor(private readonly activity: ActivityService) {}

  @Get('activity')
  @Roles('BROKER_ADMIN', 'ADMIN')
  @ApiOperation({ summary: 'What staff did, newest first' })
  @ApiZodQuery(activityQuerySchema)
  @ApiZodResponse(activityPageSchema)
  list(
    @Query(new ZodValidationPipe(activityQuerySchema)) query: ActivityQuery,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.activity.list(query, user);
  }

  @Get('listings/:id/activity')
  @Roles('AGENT', 'BROKER_ADMIN', 'ADMIN')
  @CheckOwnership('listing')
  @ApiOperation({ summary: 'Changes to a listing the caller may edit' })
  @ApiZodQuery(cursorPaginationSchema)
  @ApiZodResponse(listingHistorySchema)
  ofListing(
    @Param('id') id: string,
    @Query(new ZodValidationPipe(cursorPaginationSchema)) query: CursorPagination,
  ) {
    return this.activity.ofListing(id, query);
  }
}
