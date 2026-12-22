import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import {
  acceptStaffInviteSchema,
  createStaffInviteSchema,
  staffInviteOfferResponseSchema,
  staffInviteResponseSchema,
  staffInvitesResponseSchema,
  staffInviteTokenSchema,
} from '@homes/shared';
import type {
  AcceptStaffInviteInput,
  CreateStaffInviteInput,
  StaffInviteTokenInput,
} from '@homes/shared';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CheckOwnership } from '../../common/decorators/check-ownership.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AuthThrottlerGuard, MailThrottle } from '../auth/auth-throttler.guard';
import { StaffInvitesService } from './staff-invites.service';

@ApiTags('agents')
@Controller('agents/staff/invites')
export class StaffInvitesController {
  constructor(private readonly invites: StaffInvitesService) {}

  @Get()
  @Roles('BROKER_ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Invites that nobody has accepted yet' })
  @ApiZodResponse(staffInvitesResponseSchema)
  list(@CurrentUser() user: CurrentUserData) {
    return this.invites.list(user);
  }

  @Post()
  @Roles('BROKER_ADMIN')
  @UseGuards(AuthThrottlerGuard)
  @MailThrottle()
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Email an invite. Inviting the same address again replaces the link' })
  @ApiZodBody(createStaffInviteSchema)
  @ApiZodResponse(staffInviteResponseSchema, HttpStatus.CREATED)
  create(
    @Body(new ZodValidationPipe(createStaffInviteSchema)) dto: CreateStaffInviteInput,
    @CurrentUser() user: CurrentUserData,
    @Ip() ip: string,
  ) {
    return this.invites.create(dto, user, ip);
  }

  @Delete(':id')
  @Roles('BROKER_ADMIN')
  @CheckOwnership('staffInvite')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Cancel an invite' })
  cancel(@Param('id') id: string, @CurrentUser() user: CurrentUserData, @Ip() ip: string) {
    return this.invites.cancel(id, user, ip);
  }

  /** POST để mã không nằm trên URL và trong log. */
  @Public()
  @Post('offer')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthThrottlerGuard)
  @SkipThrottle({ account: true })
  @ApiOperation({ summary: 'What the invite in an email link offers' })
  @ApiZodBody(staffInviteTokenSchema)
  @ApiZodResponse(staffInviteOfferResponseSchema)
  offer(@Body(new ZodValidationPipe(staffInviteTokenSchema)) { token }: StaffInviteTokenInput) {
    return this.invites.offer(token);
  }

  @Public()
  @Post('accept')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(AuthThrottlerGuard)
  @SkipThrottle({ account: true })
  @ApiOperation({ summary: 'Join the brokerage. New people also send a name and a password' })
  @ApiZodBody(acceptStaffInviteSchema)
  accept(
    @Body(new ZodValidationPipe(acceptStaffInviteSchema)) dto: AcceptStaffInviteInput,
    @Ip() ip: string,
  ) {
    return this.invites.accept(dto, ip);
  }
}
