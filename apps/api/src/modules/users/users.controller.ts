import { Controller, Get, Header, Ip } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { accountExportResponseSchema, meResponseSchema } from '@homes/shared';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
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

  @Get('me/export')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Copy of the personal data kept for this account' })
  @ApiZodResponse(accountExportResponseSchema)
  exportMe(@CurrentUser() user: CurrentUserData, @Ip() ip: string) {
    return this.users.exportMe(user, ip);
  }
}
