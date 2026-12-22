import {
  Body,
  Controller,
  Get,
  Header,
  HttpStatus,
  Param,
  Post,
  Query,
  Redirect,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiExcludeEndpoint, ApiFoundResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import {
  oauthProviderSchema,
  oauthProvidersResponseSchema,
  oauthStartQuerySchema,
  type OAuthProvider,
  type OAuthStartQuery,
} from '@homes/shared';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ApiZodQuery } from '../../common/decorators/api-zod-query.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { SkipApiRateLimit } from '../../common/decorators/skip-api-rate-limit.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AuthThrottlerGuard } from './auth-throttler.guard';
import { OAuthFlowCookie } from './oauth-flow-cookie';
import { OAuthService, type CallbackParams } from './oauth.service';
import { RefreshCookie, sessionClientOf } from './refresh-cookie';

const providerPipe = new ZodValidationPipe(oauthProviderSchema);

/** Trình duyệt mở thẳng các địa chỉ này, nên lỗi được đưa về trang đăng nhập thay vì trả JSON. */
@ApiTags('auth')
@Controller('auth/oauth')
export class OAuthController {
  constructor(
    private readonly oauth: OAuthService,
    private readonly flowCookie: OAuthFlowCookie,
    private readonly refreshCookie: RefreshCookie,
  ) {}

  @Public()
  @Get('providers')
  @ApiOperation({ summary: 'List the sign-in providers that are set up' })
  @ApiZodResponse(oauthProvidersResponseSchema)
  providers() {
    return this.oauth.providers();
  }

  @Public()
  @Get(':provider')
  @SkipApiRateLimit()
  @UseGuards(AuthThrottlerGuard)
  @SkipThrottle({ account: true })
  @Header('Cache-Control', 'no-store')
  @Redirect()
  @ApiOperation({ summary: 'Send the browser to Google or Apple to sign in' })
  @ApiZodQuery(oauthStartQuerySchema)
  @ApiFoundResponse({ description: 'Redirect to the provider' })
  async start(
    @Param('provider', providerPipe) provider: OAuthProvider,
    @Query(new ZodValidationPipe(oauthStartQuerySchema)) query: OAuthStartQuery,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const { url, flow, isFormPost } = await this.oauth.start(provider, query);
    if (flow) this.flowCookie.set(reply, flow, isFormPost);
    return { url, statusCode: HttpStatus.FOUND };
  }

  @Public()
  @Get(':provider/callback')
  @SkipApiRateLimit()
  @UseGuards(AuthThrottlerGuard)
  @SkipThrottle({ account: true })
  @Header('Cache-Control', 'no-store')
  @Redirect()
  @ApiExcludeEndpoint()
  callback(
    @Param('provider', providerPipe) provider: OAuthProvider,
    @Query() params: CallbackParams,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    return this.finish(provider, params, request, reply);
  }

  @Public()
  @Post(':provider/callback')
  @SkipApiRateLimit()
  @UseGuards(AuthThrottlerGuard)
  @SkipThrottle({ account: true })
  @Header('Cache-Control', 'no-store')
  @Redirect()
  @ApiExcludeEndpoint()
  formCallback(
    @Param('provider', providerPipe) provider: OAuthProvider,
    @Body() params: CallbackParams | undefined,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    return this.finish(provider, params ?? {}, request, reply);
  }

  private async finish(
    provider: OAuthProvider,
    params: CallbackParams,
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const flow = this.flowCookie.take(request, reply);
    const result = await this.oauth.finish(provider, params, flow, sessionClientOf(request));
    if (result.session) {
      this.refreshCookie.set(reply, result.session.refreshToken, result.session.refreshExpiresAt);
      this.refreshCookie.setAccess(reply, result.session.accessToken);
    }
    // 303 để trình duyệt mở trang web bằng GET, kể cả khi Apple gọi về bằng POST.
    return { url: result.url, statusCode: HttpStatus.SEE_OTHER };
  }
}
