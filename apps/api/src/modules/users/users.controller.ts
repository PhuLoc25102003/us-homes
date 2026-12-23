import { Body, Controller, Get, Header, Ip, Patch, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  accountExportResponseSchema,
  cursorPaginationSchema,
  meResponseSchema,
  sentMessagePageSchema,
  updateMeSchema,
} from '@homes/shared';
import type { CursorPagination, UpdateMeInput } from '@homes/shared';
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

  @Get('me/messages')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Messages sent to agents from the confirmed email of the caller' })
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
