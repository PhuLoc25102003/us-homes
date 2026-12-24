import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  agentPageSchema,
  agentProfileResponseSchema,
  agentResponseSchema,
  changeStaffRoleSchema,
  cursorPaginationSchema,
  staffQuerySchema,
  removeStaffSchema,
  resetStaffMfaSchema,
  setAwaySchema,
  assigneesResponseSchema,
  staffDetailResponseSchema,
  staffPageSchema,
  updateAgentProfileSchema,
} from '@homes/shared';
import type {
  ChangeStaffRoleInput,
  CursorPagination,
  StaffQuery,
  RemoveStaffInput,
  ResetStaffMfaInput,
  SetAwayInput,
  UpdateAgentProfileInput,
} from '@homes/shared';
import { ApiPhotoBody } from '../../common/decorators/api-photo-body.decorator';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodQuery } from '../../common/decorators/api-zod-query.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CheckOwnership } from '../../common/decorators/check-ownership.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { PhotoFile } from '../../common/decorators/photo-file.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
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

  /** Chỉ đọc và sửa hồ sơ của chính người gọi, nên không nhận `id`. */
  @Get('me')
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Public profile of the caller, published or not' })
  @ApiZodResponse(agentProfileResponseSchema)
  profile(@CurrentUser() user: CurrentUserData) {
    return this.agents.profile(user);
  }

  @Put('me')
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Update the public profile of the caller' })
  @ApiZodBody(updateAgentProfileSchema)
  @ApiZodResponse(agentProfileResponseSchema)
  updateProfile(
    @Body(new ZodValidationPipe(updateAgentProfileSchema)) dto: UpdateAgentProfileInput,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.agents.updateProfile(dto, user);
  }

  @Put('me/photo')
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Set the photo of the caller: JPEG, PNG or WebP, up to 15 MB' })
  @ApiPhotoBody()
  @ApiZodResponse(agentProfileResponseSchema)
  updatePhoto(@PhotoFile() file: Buffer, @CurrentUser() user: CurrentUserData) {
    return this.agents.updatePhoto(file, user);
  }

  @Delete('me/photo')
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Remove the photo of the caller' })
  @ApiZodResponse(agentProfileResponseSchema)
  removePhoto(@CurrentUser() user: CurrentUserData) {
    return this.agents.updatePhoto(null, user);
  }

  @Get('me/colleagues')
  @Roles('AGENT', 'BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'People of the same brokerage who can cover for the caller' })
  @ApiZodResponse(assigneesResponseSchema)
  colleagues(@CurrentUser() user: CurrentUserData) {
    return this.agents.colleagues(user);
  }

  @Put('me/away')
  @Roles('AGENT', 'BROKER_ADMIN')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth()
  @ApiOperation({
    summary: 'Plan time off of the caller and who covers, or null when back at work',
  })
  @ApiZodBody(setAwaySchema)
  setOwnAway(
    @Body(new ZodValidationPipe(setAwaySchema)) away: SetAwayInput,
    @CurrentUser() user: CurrentUserData,
    @Ip() ip: string,
  ) {
    return this.agents.setAway(user.id, away, user, ip);
  }

  @Get('staff')
  @Roles('BROKER_ADMIN', 'ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Staff of the brokerage and whether they use two-step login' })
  @ApiZodQuery(staffQuerySchema)
  @ApiZodResponse(staffPageSchema)
  listStaff(
    @Query(new ZodValidationPipe(staffQuerySchema)) query: StaffQuery,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.agents.listStaff(query, user);
  }

  @Post('staff/:id/mfa/reset')
  @Roles('BROKER_ADMIN', 'ADMIN')
  @CheckOwnership('staff')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Remove two-step login for someone who lost their phone' })
  @ApiZodBody(resetStaffMfaSchema)
  resetMfa(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(resetStaffMfaSchema)) { locale }: ResetStaffMfaInput,
    @CurrentUser() user: CurrentUserData,
    @Ip() ip: string,
  ) {
    return this.agents.resetMfa(id, locale, user, ip);
  }

  @Get('staff/:id')
  @Roles('BROKER_ADMIN', 'ADMIN')
  @CheckOwnership('staff')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'One person on your staff, with how many homes and clients they have' })
  @ApiZodResponse(staffDetailResponseSchema)
  staffDetail(@Param('id') id: string) {
    return this.agents.staffDetail(id);
  }

  @Patch('staff/:id')
  @Roles('BROKER_ADMIN')
  @CheckOwnership('staff')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Make someone on your staff an agent or a manager' })
  @ApiZodBody(changeStaffRoleSchema)
  changeRole(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(changeStaffRoleSchema)) { role }: ChangeStaffRoleInput,
    @CurrentUser() user: CurrentUserData,
    @Ip() ip: string,
  ) {
    return this.agents.changeRole(id, role, user, ip);
  }

  @Put('staff/:id/away')
  @Roles('BROKER_ADMIN')
  @CheckOwnership('staff')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Plan time off of someone on your staff and who covers' })
  @ApiZodBody(setAwaySchema)
  setAway(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(setAwaySchema)) away: SetAwayInput,
    @CurrentUser() user: CurrentUserData,
    @Ip() ip: string,
  ) {
    return this.agents.setAway(id, away, user, ip);
  }

  @Post('staff/:id/lock')
  @Roles('BROKER_ADMIN')
  @CheckOwnership('staff')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Lock someone on your staff: log them out and hide their profile' })
  lock(@Param('id') id: string, @CurrentUser() user: CurrentUserData, @Ip() ip: string) {
    return this.agents.setLocked(id, true, user, ip);
  }

  @Post('staff/:id/unlock')
  @Roles('BROKER_ADMIN')
  @CheckOwnership('staff')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Unlock someone a manager locked' })
  unlock(@Param('id') id: string, @CurrentUser() user: CurrentUserData, @Ip() ip: string) {
    return this.agents.setLocked(id, false, user, ip);
  }

  /** Người bị gỡ giữ tài khoản, chỉ mất vai trò. */
  @Post('staff/:id/remove')
  @Roles('BROKER_ADMIN')
  @CheckOwnership('staff')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Remove someone from your staff and hand over their homes and leads' })
  @ApiZodBody(removeStaffSchema)
  remove(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(removeStaffSchema)) { transferToId }: RemoveStaffInput,
    @CurrentUser() user: CurrentUserData,
    @Ip() ip: string,
  ) {
    return this.agents.removeFromStaff(id, transferToId, user, ip);
  }

  /** Đứng cuối, sau `me` và `staff`. */
  @Public()
  @PublicCache()
  @Get(':id')
  @ApiOperation({ summary: 'One published agent profile' })
  @ApiZodResponse(agentResponseSchema)
  find(@Param('id') id: string) {
    return this.agents.find(id);
  }
}
