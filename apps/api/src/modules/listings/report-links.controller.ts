import { Controller, Delete, Get, HttpCode, HttpStatus, Ip, Param, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { reportLinkCreatedResponseSchema, reportLinkResponseSchema } from '@homes/shared';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CheckOwnership } from '../../common/decorators/check-ownership.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { HomeReportsService } from './home-reports.service';

/** Mọi route chỉ dành cho người sửa được căn nhà `:id`. */
@ApiTags('listings')
@ApiCookieAuth()
@Roles('AGENT', 'BROKER_ADMIN', 'ADMIN')
@CheckOwnership('listing')
@Controller('listings/:id/report-link')
export class ReportLinksController {
  constructor(private readonly reports: HomeReportsService) {}

  @Get()
  @ApiOperation({ summary: 'Whether the owner has a working report link' })
  @ApiZodResponse(reportLinkResponseSchema)
  find(@Param('id') id: string) {
    return this.reports.link(id);
  }

  @Post()
  @ApiOperation({ summary: 'Make a report link for the owner. The one made before stops working' })
  @ApiZodResponse(reportLinkCreatedResponseSchema, HttpStatus.CREATED)
  share(@Param('id') id: string, @CurrentUser() user: CurrentUserData, @Ip() ip: string) {
    return this.reports.share(id, user, ip);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Stop sharing. The link stops working right away' })
  stop(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserData,
    @Ip() ip: string,
  ): Promise<void> {
    return this.reports.stop(id, user, ip);
  }
}
