import { Body, Controller, Get, HttpCode, HttpStatus, Post, Put } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  liveTicketResponseSchema,
  notificationListResponseSchema,
  readNotificationsSchema,
  seenNotificationsSchema,
  type ReadNotificationsInput,
  type SeenNotificationsInput,
} from '@homes/shared';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { NotificationsService } from './notifications.service';

/** Việc mới của chính người gọi: luôn lọc theo `user`, không nhận id từ client. */
@ApiTags('notifications')
@ApiCookieAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'Recent news about saved homes and clients, newest first' })
  @ApiZodResponse(notificationListResponseSchema)
  list(@CurrentUser() user: CurrentUserData) {
    return this.notifications.list(user);
  }

  @Post('live-ticket')
  @ApiOperation({ summary: 'Get a short-lived ticket to open the live WebSocket' })
  @ApiZodResponse(liveTicketResponseSchema, HttpStatus.CREATED)
  liveTicket(@CurrentUser() user: CurrentUserData) {
    return this.notifications.liveTicket(user);
  }

  @Put('read')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Mark some news as read' })
  @ApiZodBody(readNotificationsSchema)
  read(
    @CurrentUser() user: CurrentUserData,
    @Body(new ZodValidationPipe(readNotificationsSchema)) { keys }: ReadNotificationsInput,
  ): Promise<void> {
    return this.notifications.read(user.id, keys);
  }

  @Put('seen')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Mark everything up to a moment as seen' })
  @ApiZodBody(seenNotificationsSchema)
  seen(
    @CurrentUser() user: CurrentUserData,
    @Body(new ZodValidationPipe(seenNotificationsSchema)) { upTo }: SeenNotificationsInput,
  ): Promise<void> {
    return this.notifications.seen(user.id, new Date(upTo));
  }
}
