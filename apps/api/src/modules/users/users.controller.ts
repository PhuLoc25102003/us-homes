import { Body, Controller, Get, Header, Ip, Patch, Put, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  accountExportResponseSchema,
  cursorPaginationSchema,
  meResponseSchema,
  myPhotoResponseSchema,
  sentMessagePageSchema,
  sharePhotoSchema,
  updateMeSchema,
} from '@homes/shared';
import type { CursorPagination, SharePhotoInput, UpdateMeInput } from '@homes/shared';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodQuery } from '../../common/decorators/api-zod-query.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { UsersService } from './users.service';

@ApiTags('users')
@ApiCookieAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Current account' })
  @ApiZodResponse(meResponseSchema)
  getMe(@CurrentUser() user: CurrentUserData) {
    return this.users.getMe(user.id);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Change the name of the current account' })
  @ApiZodBody(updateMeSchema)
  @ApiZodResponse(meResponseSchema)
  rename(
    @Body(new ZodValidationPipe(updateMeSchema)) { displayName }: UpdateMeInput,
    @CurrentUser() user: CurrentUserData,
    @Ip() ip: string,
  ) {
    return this.users.rename(user, displayName, ip);
  }

  @Get('me/photo')
  @ApiOperation({ summary: 'Google photo of the current account and whether agents may see it' })
  @ApiZodResponse(myPhotoResponseSchema)
  getPhoto(@CurrentUser() user: CurrentUserData) {
    return this.users.getPhoto(user);
  }

  @Put('me/photo')
  @ApiOperation({ summary: 'Let agents who have replied see the photo, or stop' })
  @ApiZodBody(sharePhotoSchema)
  @ApiZodResponse(myPhotoResponseSchema)
  sharePhoto(
    @Body(new ZodValidationPipe(sharePhotoSchema)) { isShared }: SharePhotoInput,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.users.sharePhoto(user, isShared);
  }

  @Get('me/messages')
  @Header('Cache-Control', 'no-store')
  // Web dùng `/users/me/threads`. Xoá ở lần deploy sau.
  @ApiOperation({
    deprecated: true,
    summary: 'Messages sent to agents from the confirmed email of the caller',
  })
  @ApiZodQuery(cursorPaginationSchema)
  @ApiZodResponse(sentMessagePageSchema)
  sentMessages(
    @Query(new ZodValidationPipe(cursorPaginationSchema)) query: CursorPagination,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.users.sentMessages(user, query);
  }

  @Get('me/export')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Copy of the personal data kept for this account' })
  @ApiZodResponse(accountExportResponseSchema)
  exportMe(@CurrentUser() user: CurrentUserData, @Ip() ip: string) {
    return this.users.exportMe(user, ip);
  }
}
