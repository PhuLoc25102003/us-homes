import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { CHAT_LINK_DAYS } from '@homes/shared';
import type { Env } from '../../config/env';
import { linkInvalid } from './lead-access';
import type { ClientKey } from './leads.repository';
import { ThreadsRepository } from './threads.repository';

const AUDIENCE = 'chat';

/**
 * Link trong mail cho khách không có tài khoản: chỉ mở được cuộc trò chuyện của tin đó, và chỉ những tin
 * gửi bằng đúng email đã nhận mail. Mã chỉ có mã của tin, không có email.
 */
@Injectable()
export class ChatLinksService {
  private readonly tokens = new JwtService();

  constructor(
    private readonly threads: ThreadsRepository,
    private readonly config: ConfigService<Env, true>,
  ) {}

  create(leadId: string): Promise<string> {
    return this.tokens.signAsync(
      {},
      {
        secret: this.config.get('AUTH_SECRET', { infer: true }),
        subject: leadId,
        audience: AUDIENCE,
        expiresIn: `${CHAT_LINK_DAYS}d`,
      },
    );
  }

  /** Ném `LINK_INVALID` khi mã sai, hết hạn, hoặc tin không còn. */
  async read(token: string): Promise<Extract<ClientKey, { threadId: string }>> {
    const payload = await this.tokens
      .verifyAsync<{ sub?: unknown }>(token, {
        secret: this.config.get('AUTH_SECRET', { infer: true }),
        audience: AUDIENCE,
      })
      .catch(() => null);
    const lead = typeof payload?.sub === 'string' ? await this.threads.findLead(payload.sub) : null;
    if (!lead?.threadId || !lead.email) throw linkInvalid();
    return { threadId: lead.threadId, email: lead.email };
  }
}
