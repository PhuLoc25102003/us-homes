import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  siteOverviewResponseSchema,
  updateUserAccessSchema,
  userDetailResponseSchema,
  userPageSchema,
  userSearchSchema,
} from '@homes/shared';
import type { UpdateUserAccessInput, UserSearch } from '@homes/shared';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { UserAdminService } from './user-admin.service';

/** Chỉ ADMIN. Tài khoản của chính mình ở `UsersController`. */
@ApiTags('users')
@ApiCookieAuth()
@Roles('ADMIN')
@Controller('users')
export class UserAdminController {
  constructor(private readonly users: UserAdminService) {}

  @Post('search')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Find accounts by name or email' })
  @ApiZodBody(userSearchSchema)
  @ApiZodResponse(userPageSchema)
  search(
    @Body(new ZodValidationPipe(userSearchSchema)) query: UserSearch,
    @CurrentUser() admin: CurrentUserData,
    @Ip() ip: string,
  ) {
    return this.users.search(query, admin, ip);
  }

  /** Đứng trước `:id`, nếu không `overview` bị hiểu là một id. */
  @Get('overview')
  @ApiOperation({
    summary: 'Accounts, homes and brokerages of the whole site, without client data',
  })
  @ApiZodResponse(siteOverviewResponseSchema)
  overview() {
    return this.users.overview();
  }

  @Get(':id')
  @ApiOperation({ summary: 'One account' })
  @ApiZodResponse(userDetailResponseSchema)
  detail(@Param('id') id: string, @CurrentUser() admin: CurrentUserData, @Ip() ip: string) {
    return this.users.detail(id, admin, ip);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Change the role and brokerage of an account' })
  @ApiZodBody(updateUserAccessSchema)
  updateAccess(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateUserAccessSchema)) dto: UpdateUserAccessInput,
    @CurrentUser() admin: CurrentUserData,
    @Ip() ip: string,
  ) {
    return this.users.updateAccess(id, dto, admin, ip);
  }

  @Post(':id/lock')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Lock an account and log it out everywhere' })
  lock(@Param('id') id: string, @CurrentUser() admin: CurrentUserData, @Ip() ip: string) {
    return this.users.setLocked(id, true, admin, ip);
  }

  @Post(':id/unlock')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Unlock an account' })
  unlock(@Param('id') id: string, @CurrentUser() admin: CurrentUserData, @Ip() ip: string) {
    return this.users.setLocked(id, false, admin, ip);
  }
}
