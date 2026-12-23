import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { homeReportResponseSchema, reportTokenSchema, type ReportTokenInput } from '@homes/shared';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { HomeReportsService } from './home-reports.service';

@ApiTags('listings')
@Controller('home-report')
export class HomeReportsController {
  constructor(private readonly reports: HomeReportsService) {}

  /** Mã 256 bit trong link là quyền xem. POST để mã không nằm trên URL và trong log. */
  @Public()
  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'How much interest a home is getting, for its owner. Numbers only' })
  @ApiZodBody(reportTokenSchema)
  @ApiZodResponse(homeReportResponseSchema)
  open(@Body(new ZodValidationPipe(reportTokenSchema)) { token }: ReportTokenInput) {
    return this.reports.open(token);
  }
}
