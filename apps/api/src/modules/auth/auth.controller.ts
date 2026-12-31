import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Ip,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginCodeSchema,
  loginResponseSchema,
  loginSchema,
  meResponseSchema,
  mfaCodeSchema,
  passwordLinkSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '@homes/shared';
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginCodeInput,
  LoginInput,
  MfaCodeInput,
  PasswordLinkInput,
  RegisterInput,
  ResetPasswordInput,
  VerifyEmailInput,
} from '@homes/shared';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { SkipApiRateLimit } from '../../common/decorators/skip-api-rate-limit.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { applyCookies, SessionService } from '../../common/auth/session.service';
import {
  AccountThrottle,
  AuthThrottlerGuard,
  LoginThrottle,
  MailThrottle,
  SignupThrottle,
} from './auth-throttler.guard';
import { AuthService } from './auth.service';

@ApiTags('auth')
@Controller('auth')
@SkipApiRateLimit()
@UseGuards(AuthThrottlerGuard)
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
  ) {}

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  @SignupThrottle()
  @ApiOperation({ summary: 'Register with email and password, then confirm by email' })
  @ApiZodBody(registerSchema)
  register(@Body(new ZodValidationPipe(registerSchema)) dto: RegisterInput, @Ip() ip: string) {
    return this.auth.register(dto, ip);
  }

  @Public()
  @Post('login')
  @LoginThrottle()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Log in with email and password' })
  @ApiZodBody(loginSchema)
  @ApiZodResponse(loginResponseSchema)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) dto: LoginInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const { body, cookies } = await this.auth.login(dto, request);
    applyCookies(reply, cookies);
    return body;
  }

  @Public()
  @Post('login/email-code')
  @HttpCode(HttpStatus.ACCEPTED)
  @MailThrottle()
  @ApiOperation({ summary: 'Email a code for logging in without a password' })
  @ApiZodBody(forgotPasswordSchema)
  sendLoginCode(
    @Body(new ZodValidationPipe(forgotPasswordSchema)) dto: ForgotPasswordInput,
    @Ip() ip: string,
  ) {
    return this.auth.sendLoginCode(dto, ip);
  }

  @Public()
  @Post('login/email-code/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Log in with the code that was sent by email' })
  @ApiZodBody(loginCodeSchema)
  @ApiZodResponse(loginResponseSchema)
  async loginWithCode(
    @Body(new ZodValidationPipe(loginCodeSchema)) dto: LoginCodeInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const { body, cookies } = await this.auth.loginWithCode(dto, request);
    applyCookies(reply, cookies);
    return body;
  }

  @Public()
  @Post('login/code')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Finish logging in with a code from an app or a backup code' })
  @ApiZodBody(mfaCodeSchema)
  @ApiZodResponse(meResponseSchema)
  async finishLogin(
    @Body(new ZodValidationPipe(mfaCodeSchema)) dto: MfaCodeInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const { body, cookies } = await this.auth.finishLogin(dto, request);
    applyCookies(reply, cookies);
    return body;
  }

  @Public()
  @Post('verify-email')
  @HttpCode(HttpStatus.NO_CONTENT)
  @SkipThrottle({ account: true })
  @ApiOperation({ summary: 'Confirm an email address with the link that was sent to it' })
  @ApiZodBody(verifyEmailSchema)
  verifyEmail(@Body(new ZodValidationPipe(verifyEmailSchema)) { token }: VerifyEmailInput) {
    return this.sessions.verifyEmail(token);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.ACCEPTED)
  @MailThrottle()
  @ApiOperation({ summary: 'Email a link for choosing a new password' })
  @ApiZodBody(forgotPasswordSchema)
  forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema)) dto: ForgotPasswordInput,
    @Ip() ip: string,
  ) {
    return this.auth.forgotPassword(dto, ip);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @SkipThrottle({ account: true })
  @ApiOperation({ summary: 'Set a new password and log out of every device' })
  @ApiZodBody(resetPasswordSchema)
  resetPassword(@Body(new ZodValidationPipe(resetPasswordSchema)) dto: ResetPasswordInput) {
    return this.sessions.resetPassword(dto);
  }

  @Post('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @AccountThrottle()
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Change the password and log out of every other device' })
  @ApiZodBody(changePasswordSchema)
  async changePassword(
    @CurrentUser() user: CurrentUserData,
    @Body(new ZodValidationPipe(changePasswordSchema)) dto: ChangePasswordInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    applyCookies(reply, await this.auth.changePassword(user, dto, request));
  }

  @Post('password/link')
  @HttpCode(HttpStatus.NO_CONTENT)
  @AccountThrottle()
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Email the caller a link for setting a password' })
  @ApiZodBody(passwordLinkSchema)
  sendPasswordLink(
    @CurrentUser() user: CurrentUserData,
    @Body(new ZodValidationPipe(passwordLinkSchema)) { locale }: PasswordLinkInput,
  ) {
    return this.auth.sendPasswordLink(user, locale);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @SkipThrottle({ ip: true, account: true })
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Log out of this device' })
  async logout(@Req() request: FastifyRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    applyCookies(reply, await this.sessions.end(request));
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  @SkipThrottle({ ip: true, account: true })
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Log out of every device' })
  async logoutAll(@Req() request: FastifyRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    applyCookies(reply, await this.sessions.endAll(request));
  }
}
