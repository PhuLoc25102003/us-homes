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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { loginSchema, sessionResponseSchema, registerSchema } from '@homes/shared';
import type { LoginInput, RegisterInput } from '@homes/shared';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { InvalidRefreshTokenError } from './auth-session.service';
import { AuthThrottlerGuard, RefreshThrottle, RegisterThrottle } from './auth-throttler.guard';
import { SkipApiRateLimit } from '../../common/decorators/skip-api-rate-limit.decorator';
import { AuthService } from './auth.service';
import { RefreshCookie, sessionClientOf } from './refresh-cookie';

@ApiTags('auth')
@Controller('auth')
@SkipApiRateLimit()
@UseGuards(AuthThrottlerGuard)
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly refreshCookie: RefreshCookie,
  ) {}

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  @RegisterThrottle()
  @ApiOperation({ summary: 'Register with email and password' })
  @ApiZodBody(registerSchema)
  register(@Body(new ZodValidationPipe(registerSchema)) dto: RegisterInput, @Ip() ip: string) {
    return this.auth.register(dto, ip);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Log in with email and password' })
  @ApiZodBody(loginSchema)
  @ApiZodResponse(sessionResponseSchema)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) dto: LoginInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.auth.login(dto, sessionClientOf(request));
    this.refreshCookie.set(reply, result.refreshToken, result.refreshExpiresAt);
    this.refreshCookie.setAccess(reply, result.body.data.accessToken);
    return result.body;
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @RefreshThrottle()
  @ApiOperation({ summary: 'Issue a new access token from the refresh cookie' })
  @ApiZodResponse(sessionResponseSchema)
  async refresh(@Req() request: FastifyRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    this.refreshCookie.assertTrustedOrigin(request);
    try {
      const token = this.refreshCookie.read(request);
      const result = await this.auth.refresh(token, sessionClientOf(request));
      this.refreshCookie.set(reply, result.refreshToken, result.refreshExpiresAt);
      this.refreshCookie.setAccess(reply, result.body.data.accessToken);
      return result.body;
    } catch (error) {
      if (error instanceof InvalidRefreshTokenError) {
        this.refreshCookie.clear(reply);
      }
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @SkipThrottle({ ip: true, account: true })
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Log out of this device' })
  async logout(
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<void> {
    await this.auth.logout(user.id, this.refreshCookie.read(request));
    this.refreshCookie.clear(reply);
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  @SkipThrottle({ ip: true, account: true })
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Log out of every device' })
  async logoutAll(
    @CurrentUser() user: CurrentUserData,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<void> {
    await this.auth.logoutAll(user.id);
    this.refreshCookie.clear(reply);
  }
}
