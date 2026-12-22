import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { oauthProviderSchema, oauthStartQuerySchema } from '@homes/shared';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { Env } from '../../config/env';

const NAME = 'oauth_flow';
const PATH = '/api/v1/auth/oauth';
const MAX_AGE_SECONDS = 10 * 60;

const flowSchema = oauthStartQuerySchema.extend({
  provider: oauthProviderSchema,
  state: z.string().min(1),
  nonce: z.string().min(1),
  verifier: z.string().min(1),
});
export type OAuthFlow = z.infer<typeof flowSchema>;

/** Nhớ một lượt đăng nhập ngoài ở đúng trình duyệt đã bắt đầu, để không ai gửi hộ link gọi về. */
@Injectable()
export class OAuthFlowCookie {
  private readonly isProduction: boolean;

  constructor(config: ConfigService<Env, true>) {
    this.isProduction = config.get('NODE_ENV', { infer: true }) === 'production';
  }

  set(reply: FastifyReply, flow: OAuthFlow, isFormPost: boolean): void {
    void reply.setCookie(NAME, Buffer.from(JSON.stringify(flow)).toString('base64url'), {
      httpOnly: true,
      path: PATH,
      maxAge: MAX_AGE_SECONDS,
      // Apple gọi về bằng POST từ trang của họ: cookie `Lax` sẽ không được gửi kèm.
      sameSite: isFormPost ? 'none' : 'lax',
      secure: isFormPost || this.isProduction,
    });
  }

  /** Đọc xong thì xoá: mỗi lượt chỉ dùng một lần. */
  take(request: FastifyRequest, reply: FastifyReply): OAuthFlow | null {
    const value = request.cookies[NAME];
    void reply.clearCookie(NAME, { path: PATH });
    if (!value) return null;
    try {
      const decoded: unknown = JSON.parse(Buffer.from(value, 'base64url').toString());
      return flowSchema.safeParse(decoded).data ?? null;
    } catch {
      return null;
    }
  }
}
