import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  replyTourSchema,
  tourInviteResponseSchema,
  tourTokenSchema,
  type ReplyTourInput,
  type TourTokenInput,
} from '@homes/shared';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AuthThrottlerGuard, RegisterThrottle } from '../auth/auth-throttler.guard';
import { ToursService } from './tours.service';

/** Mã 256 bit trong link là quyền xem và trả lời. POST để mã không nằm trên URL và trong log. */
@ApiTags('leads')
@Public()
@Controller('visit')
export class TourRepliesController {
  constructor(private readonly tours: ToursService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Time and home of a visit, for the client with the link' })
  @ApiZodBody(tourTokenSchema)
  @ApiZodResponse(tourInviteResponseSchema)
  open(@Body(new ZodValidationPipe(tourTokenSchema)) { token }: TourTokenInput) {
    return this.tours.invite(token);
  }

  /** Giới hạn theo IP vì mỗi câu trả lời mới gửi một mail cho agent. */
  @Post('reply')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthThrottlerGuard)
  @RegisterThrottle()
  @ApiOperation({ summary: 'Accept the time of a visit, or ask for another one' })
  @ApiZodBody(replyTourSchema)
  @ApiZodResponse(tourInviteResponseSchema)
  reply(@Body(new ZodValidationPipe(replyTourSchema)) dto: ReplyTourInput) {
    return this.tours.reply(dto);
  }
}
