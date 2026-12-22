import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import {
  addPasskeySchema,
  meResponseSchema,
  mfaPasswordSchema,
  passkeyCreationOptionsResponseSchema,
  passkeyListResponseSchema,
  passkeyLoginSchema,
  passkeyRequestOptionsResponseSchema,
} from '@homes/shared';
import type { AddPasskeyInput, MfaPasswordInput, PasskeyLoginInput } from '@homes/shared';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { applyCookies } from '../../common/auth/session.service';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AccountThrottle, AuthThrottlerGuard } from './auth-throttler.guard';
import { AuthService } from './auth.service';
import { PasskeysService } from './passkeys.service';

@ApiTags('auth')
@Controller('auth')
@UseGuards(AuthThrottlerGuard)
export class PasskeysController {
  constructor(
    private readonly passkeys: PasskeysService,
    private readonly auth: AuthService,
  ) {}

  @Get('passkeys')
  @SkipThrottle({ ip: true, account: true })
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Passkeys of the current account' })
  @ApiZodResponse(passkeyListResponseSchema)
  list(@Req() request: FastifyRequest) {
    return this.passkeys.list(request);
  }

  @Post('passkeys/options')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @AccountThrottle()
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Start adding a passkey. Asks for the password if there is one' })
  @ApiZodBody(mfaPasswordSchema)
  @ApiZodResponse(passkeyCreationOptionsResponseSchema)
  async start(
    @CurrentUser() user: CurrentUserData,
    @Body(new ZodValidationPipe(mfaPasswordSchema)) dto: MfaPasswordInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const { body, cookies } = await this.passkeys.start(user, dto, request);
    applyCookies(reply, cookies);
    return body;
  }

  @Post('passkeys')
  @HttpCode(HttpStatus.NO_CONTENT)
  @AccountThrottle()
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Save the passkey that the browser created' })
  @ApiZodBody(addPasskeySchema)
  add(
    @CurrentUser() user: CurrentUserData,
    @Body(new ZodValidationPipe(addPasskeySchema)) dto: AddPasskeyInput,
    @Req() request: FastifyRequest,
  ) {
    return this.passkeys.add(user, dto, request);
  }

  @Delete('passkeys/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @SkipThrottle({ ip: true, account: true })
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Remove a passkey of the current account' })
  remove(
    @CurrentUser() user: CurrentUserData,
    @Param('id') id: string,
    @Req() request: FastifyRequest,
  ) {
    return this.passkeys.remove(user, id, request);
  }

  @Public()
  @Post('login/passkey/options')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @SkipThrottle({ account: true })
  @ApiOperation({ summary: 'Start logging in with a passkey' })
  @ApiZodResponse(passkeyRequestOptionsResponseSchema)
  async startLogin(@Res({ passthrough: true }) reply: FastifyReply) {
    const { body, cookies } = await this.auth.startPasskeyLogin();
    applyCookies(reply, cookies);
    return body;
  }

  @Public()
  @Post('login/passkey')
  @HttpCode(HttpStatus.OK)
  @SkipThrottle({ account: true })
  @ApiOperation({ summary: 'Log in with a passkey' })
  @ApiZodBody(passkeyLoginSchema)
  @ApiZodResponse(meResponseSchema)
  async login(
    @Body(new ZodValidationPipe(passkeyLoginSchema)) dto: PasskeyLoginInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const { body, cookies } = await this.auth.loginWithPasskey(dto, request);
    applyCookies(reply, cookies);
    return body;
  }
}
