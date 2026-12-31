import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import {
  mfaBackupCodesResponseSchema,
  mfaCodeSchema,
  mfaPasswordSchema,
  mfaSetupResponseSchema,
  mfaStatusResponseSchema,
} from '@homes/shared';
import type { MfaCodeInput, MfaPasswordInput } from '@homes/shared';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { applyCookies } from '../../common/auth/session.service';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AccountThrottle, AuthThrottlerGuard } from './auth-throttler.guard';
import { MfaService } from './mfa.service';

const passwordPipe = new ZodValidationPipe(mfaPasswordSchema);

@ApiTags('auth')
@ApiCookieAuth()
@Controller('auth/mfa')
@UseGuards(AuthThrottlerGuard)
@AccountThrottle()
export class MfaController {
  constructor(private readonly mfa: MfaService) {}

  @Get()
  @SkipThrottle({ ip: true, account: true })
  @ApiOperation({ summary: 'Two-step login settings of the current account' })
  @ApiZodResponse(mfaStatusResponseSchema)
  status(@CurrentUser() user: CurrentUserData) {
    return this.mfa.status(user);
  }

  @Post('setup')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Get a key for an authenticator app. Not active until confirmed' })
  @ApiZodBody(mfaPasswordSchema)
  @ApiZodResponse(mfaSetupResponseSchema)
  setUp(
    @CurrentUser() user: CurrentUserData,
    @Body(passwordPipe) dto: MfaPasswordInput,
    @Req() request: FastifyRequest,
  ) {
    return this.mfa.setUp(user, dto, request);
  }

  @Post('confirm')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Turn on two-step login with the first code from the app' })
  @ApiZodBody(mfaCodeSchema)
  async confirm(
    @CurrentUser() user: CurrentUserData,
    @Body(new ZodValidationPipe(mfaCodeSchema)) dto: MfaCodeInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    applyCookies(reply, await this.mfa.confirm(user, dto, request));
  }

  @Post('disable')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Turn off two-step login' })
  @ApiZodBody(mfaPasswordSchema)
  async disable(
    @CurrentUser() user: CurrentUserData,
    @Body(passwordPipe) dto: MfaPasswordInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    applyCookies(reply, await this.mfa.disable(user, dto, request));
  }

  @Post('backup-codes')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Replace the backup codes' })
  @ApiZodBody(mfaPasswordSchema)
  @ApiZodResponse(mfaBackupCodesResponseSchema)
  renewBackupCodes(
    @CurrentUser() user: CurrentUserData,
    @Body(passwordPipe) dto: MfaPasswordInput,
    @Req() request: FastifyRequest,
  ) {
    return this.mfa.renewBackupCodes(user, dto, request);
  }
}
